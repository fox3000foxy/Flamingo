#pragma once
#include <array>
#include <cstdio>
#include "stream_fft.hpp"

inline bool load_pitch_tables(char** argv, StreamFFT& fft,
    std::array<float,5760>& win, std::array<float,5760>& swin,
    std::array<float,5760>& norm) {
    auto f = fopen(argv[1], "rb");
    if (!f) return false;
    fft.load(f);
    fclose(f);
    auto read = [](const char* path, long offset, auto& buffer) {
        auto file = fopen(path, "rb");
        if (!file) return false;
        const bool ok = fseek(file, offset, SEEK_SET) == 0 &&
            fread(buffer.data(), sizeof(float), buffer.size(), file) == buffer.size();
        fclose(file);
        return ok;
    };
    return read(argv[2], 32, win) && read(argv[3], 32, swin) &&
           read(argv[4], 16+4*(7201+5760), norm);
}
