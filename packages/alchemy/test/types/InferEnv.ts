import * as Cloudflare from "@/Cloudflare";
import { Counter } from "../Cloudflare/Workers/fixtures/tagged-do/object.ts";

/**
 * Type-level regression test for two `InferEnv` bugs (repro on
 * alchemy@2.0.0-beta.45):
 *
 *  1. `Cloudflare.InferEnv<typeof W>` for a self-referential worker class
 *     `class W extends Cloudflare.Worker<W, ...>()() {}` used to trip
 *     `TS2589: Type instantiation is excessively deep and possibly infinite`
 *     because the `Worker<any>` branch recursed through `W["Props"]["env"]`
 *     and never bottomed out on the self-reference.
 *
 *  2. On the modular 3-arg DO-hosting form
 *     `Cloudflare.Worker<W, Shape, SomeDO>()("name", { env: {...} })`, the
 *     declared `env` literal was erased to `{ [x: string]: any }` because the
 *     overload typed `props` as `InputProps<Resource["Props"]>` with
 *     `Resource = Worker<any>`, so the bindings were never captured into a
 *     type param.
 *
 * If either regresses, this file fails to typecheck.
 */

// Self-referential worker on the 3-arg modular (DO-hosting) overload, with a
// declared `env` literal — exercises both bugs at once.
export class EnvWorker extends Cloudflare.Worker<EnvWorker, {}, Counter>()(
  "InferEnvTestWorker",
  {
    main: import.meta.filename,
    env: {
      FOO: "bar",
      COUNT: 7,
    },
  },
) {}

// Bug 1: this line must not emit TS2589.
// Bug 2: the resolved env must carry the real literal, not `{ [x: string]: any }`.
export type EnvWorkerEnv = Cloudflare.InferEnv<typeof EnvWorker>;

// Compile-time assertion helpers.
type Assert<T extends true> = T;
type Extends<A, B> = A extends B ? true : false;

// FOO/COUNT must be present and concretely typed (string / number), proving the
// env literal threaded through rather than collapsing to `any`.
type _FooIsString = Assert<Extends<EnvWorkerEnv["FOO"], string>>;
type _CountIsNumber = Assert<Extends<EnvWorkerEnv["COUNT"], number>>;

// Negative check: a plain index signature (`any`) erasure would make this
// extends-check pass; a precise literal shape makes it fail. We assert the
// resolved env is NOT just an arbitrary index signature.
type IsErased = string extends keyof EnvWorkerEnv ? true : false;
type _NotErased = Assert<Extends<IsErased, false>>;

// silence "unused type" lint without runtime cost
export type _Checks = [_FooIsString, _CountIsNumber, _NotErased];
