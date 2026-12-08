// SPDX-License-Identifier: GPL-3.0-or-later
// Linux PipeWire streaming bridge. PCM is mono f32 at 48 kHz, 480 frames/block.
#include "engine/api/flamingo.h"
#include <array>
#include <cerrno>
#include <csignal>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <string>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>
#include <vector>

namespace {
volatile sig_atomic_t running = 1;
void stop(int) { running = 0; }
struct Child { pid_t pid = -1; int fd = -1; };
Child spawn_pipe(const std::vector<std::string>& args, bool capture) {
    int pipefd[2];
    if (pipe(pipefd) != 0) return {};
    pid_t pid = fork();
    if (pid == 0) {
        if (capture) dup2(pipefd[1], STDOUT_FILENO);
        else dup2(pipefd[0], STDIN_FILENO);
        close(pipefd[0]); close(pipefd[1]);
        std::vector<char*> argv;
        for (auto& arg : args) argv.push_back(const_cast<char*>(arg.c_str()));
        argv.push_back(nullptr);
        execvp(argv[0], argv.data());
        _exit(127);
    }
    if (pid < 0) { close(pipefd[0]); close(pipefd[1]); return {}; }
    close(capture ? pipefd[1] : pipefd[0]);
    return {pid, capture ? pipefd[0] : pipefd[1]};
}
bool read_exact(int fd, void* dest, size_t count) {
    auto* data = static_cast<unsigned char*>(dest);
    while (count && running) {
        const ssize_t n = read(fd, data, count);
        if (n > 0) { data += n; count -= static_cast<size_t>(n); }
        else if (n < 0 && errno == EINTR) continue;
        else return false;
    }
    return count == 0;
}
bool write_exact(int fd, const void* src, size_t count) {
    auto* data = static_cast<const unsigned char*>(src);
    while (count && running) {
        const ssize_t n = write(fd, data, count);
        if (n > 0) { data += n; count -= static_cast<size_t>(n); }
        else if (n < 0 && errno == EINTR) continue;
        else return false;
    }
    return count == 0;
}
void terminate(Child& child) {
    if (child.fd >= 0) close(child.fd);
    if (child.pid > 0) { kill(child.pid, SIGTERM); waitpid(child.pid, nullptr, 0); }
}
}
int main(int argc, char** argv) {
    if (argc < 2) {
        std::cerr << "Usage: flamingo-pipewire EFFECT [--input NODE] [--output NODE] [--asset PATH ...] [--bypass]\n";
        return 2;
    }
    std::string effect = argv[1], input, output;
    std::vector<const char*> assets;
    bool bypass = false;
    for (int i = 2; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg == "--input" && i + 1 < argc) input = argv[++i];
        else if (arg == "--output" && i + 1 < argc) output = argv[++i];
        else if (arg == "--asset" && i + 1 < argc) assets.push_back(argv[++i]);
        else if (arg == "--bypass") bypass = true;
        else { std::cerr << "Unknown or incomplete argument: " << arg << '\n'; return 2; }
    }
    flamingo_session* session = bypass ? nullptr : flamingo_create(effect.c_str(), assets.data(), static_cast<unsigned>(assets.size()));
    if (!bypass && !session) { std::cerr << "Cannot initialize effect (check asset paths)\n"; return 1; }
    std::vector<std::string> record = {"pw-record", "--raw", "--rate", "48000", "--channels", "1", "--format", "f32", "--latency", "10ms"};
    std::vector<std::string> play = {"pw-play", "--raw", "--rate", "48000", "--channels", "1", "--format", "f32", "--latency", "10ms"};
    if (!input.empty()) { record.push_back("--target"); record.push_back(input); }
    if (!output.empty()) { play.push_back("--target"); play.push_back(output); }
    record.push_back("-"); play.push_back("-");
    std::signal(SIGINT, stop); std::signal(SIGTERM, stop);
    // Ignore broken pipe: output failure should terminate the loop cleanly.
    std::signal(SIGPIPE, SIG_IGN);
    Child source = spawn_pipe(record, true);
    Child sink = spawn_pipe(play, false);
    if (source.pid < 0 || sink.pid < 0) {
        std::cerr << "Could not start PipeWire streams\n";
        terminate(source); terminate(sink); flamingo_destroy(session); return 1;
    }
    std::array<float, 480> frame{};
    std::cerr << "Flamingo PipeWire bridge started: " << effect << (bypass ? " (bypass)" : "") << '\n';
    while (running && read_exact(source.fd, frame.data(), sizeof(frame))) {
        if (session && flamingo_process(session, frame.data(), 480) != 0) {
            std::cerr << "Flamingo processing failed\n";
            break;
        }
        if (!write_exact(sink.fd, frame.data(), sizeof(frame))) break;
    }
    terminate(source); terminate(sink);
    flamingo_destroy(session);
    return 0;
}
