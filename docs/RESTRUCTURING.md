# 0.2 restructuring
Baseline: v0.1.0 (3649892). No intentional acoustic changes.
1. Establish reproducible build and regression harness before moving implementation.
2. Inventory active renderer dependencies; separate experimental code from production.
3. Move common DSP primitives into shared modules, preserve floating-point order.
4. Unify neural resources, warmup and session lifecycle.
5. Introduce public C++ and C session APIs, explicit configuration and error handling.
6. Generate initialization tables independently and compare against reference.
7. Measure acoustic similarity, CPU, latency and memory before optimization.
Acoustic thresholds: >=99 excellent, >=95 good, >=90 passable, <90 reject. These are provisional until calibrated. Audible degradation is not acceptable regardless of score.
