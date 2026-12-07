#pragma once
#include <cstdint>
#include <cstddef>
namespace flamingo_port::native_constants {
inline constexpr float postprocess_time_factor=0.05f;
inline constexpr float postprocess_peak_limit=0.99f;
inline constexpr float limiter_to_bin=128.0f;
inline constexpr float limiter_from_bin=0.0078125f;
inline constexpr float unity=1.0f;
inline constexpr float deepfried_gain=0.7f;
inline constexpr std::size_t limiter_history_length=100;
inline constexpr std::int64_t limiter_bin_min=0;
inline constexpr std::int64_t limiter_bin_max=128;
inline constexpr float limiter_input_gain=7.0f;
inline constexpr float limiter_output_gain=8.0f;
inline constexpr double limiter_window_a_seconds=0.12;
inline constexpr double limiter_window_b_seconds=0.03;
inline constexpr float limiter_level_scale=2000.0f;
inline constexpr std::uint32_t abs_mask=0x7fffffffu;
inline constexpr std::uint32_t sign_mask=0x80000000u;
}
