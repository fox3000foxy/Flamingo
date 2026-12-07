#ifndef FLAMINGO_H
#define FLAMINGO_H
#ifdef __cplusplus
extern "C" {
#endif
typedef struct flamingo_session flamingo_session;
/* Fixed mono float32, 48 kHz, 480 samples per call.
   Paths: effect-specific tables, or neural models directory, embedding, kernel. */
flamingo_session* flamingo_create(const char* effect, const char* const* paths, unsigned count);
int flamingo_process(flamingo_session* session, float* samples, unsigned count);
void flamingo_destroy(flamingo_session* session);
#ifdef __cplusplus
}
#endif
#endif
