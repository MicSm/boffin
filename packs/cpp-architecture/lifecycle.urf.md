# C++ Lifecycle Leaf

## KERNELS

```text
CPP-K22|stage=3|scope=raii-guard-ownership-move|kernel=arm the RAII owner with the raw resource before later work can throw or allocate
CPP-K23|stage=3|scope=ctor-start-stop-split|kernel=split producer-like subsystems into inert construction plus explicit Start and Stop phases
CPP-K24|stage=3|scope=publication-after-start|kernel=publish canonical accessors only after all required internal producers have started successfully
CPP-K25|stage=3|scope=reverse-teardown-order|kernel=encode teardown in reverse startup order for composite objects with multiple registrations
CPP-K26|stage=3|scope=instance-owned-control-state|kernel=attach mutable control state to the concrete runtime instance that advances it
CPP-K28|stage=3|scope=owned-worker-join|kernel=treat launched worker threads as owned lifecycle resources by waking blockers and joining every worker on teardown paths
CPP-K29|stage=3|scope=context-owned-scratch|kernel=keep per-resource scratch state on the owning processor or resolver instance
CPP-K30|stage=3|scope=loop-phased-transition|kernel=queue state transitions and run enter exit cleanup and destruction at a stable main-loop phase with explicit previous and next states
CPP-K53|stage=3|scope=canonical-owner-free|kernel=free a shared resource only through its single canonical owner and treat every other holder or error path that only borrowed the reference as non-owning
CPP-K69|stage=3|scope=context-interrupt-object|kernel=model interrupt and shutdown signaling as an owned object exposing signal poll wait and reset with the platform wake mechanism encapsulated and hang instances off the root context instead of scattering static flags pipes and free functions
CPP-K70|stage=3|scope=request-query-signal-split|kernel=split a lifecycle stop signal into a query object for polling and waiting and a separate request function that triggers the stop and owns its composed follow-up wakeups
CPP-K71|stage=3|scope=worker-handle-owner|kernel=place a background thread handle on the context object that starts and joins it rather than as a public member of a subsystem that never uses the handle
CPP-K72|stage=3|scope=object-minted-reset-guard|kernel=when an object supports scoped temporary mutation that must be undone let the object mint a non-transferable guard that restores base state on scope exit
CPP-K73|stage=3|scope=named-startup-sequence|kernel=extract self-contained startup phases from mega-init functions into named sequence functions with a documented outcome taxonomy distinguishing success interruption recoverable and fatal failure
CPP-K74|stage=3|scope=os-handle-raii-move-only|kernel=wrap raw OS handle pairs in a move-only RAII type with a fallible factory explicit endpoint ownership transfer and retry and error semantics internalized in its methods
```

## EXCLUDES

```text
CPP-X22|stage=3|scope=deferred-guard-arm|violation=do not create an empty RAII owner and arm it only after later work can throw or allocate
CPP-X23|stage=3|scope=ctor-bound-registration|violation=do not perform callback or hook registration directly inside constructors and hope destructor cleanup will model the lifecycle
CPP-X24|stage=3|scope=premature-canonical-publication|violation=do not publish a canonical accessor before all required producers have started successfully
CPP-X25|stage=3|scope=teardown-order-implicit|violation=do not rely on implicit destructor behavior when rollback and unload need a defined reverse-of-start sequence
CPP-X26|stage=3|scope=globalized-control-state|violation=do not store per-instance control state in a process-wide owner and let one instance affect unrelated coexisting instances
CPP-X28|stage=3|scope=detached-worker-lifecycle|violation=do not detach executor-owned worker threads or wait uninterruptibly on dependencies during cancellation and teardown
CPP-X29|stage=3|scope=global-scratch-state|violation=do not store per-resource temporary state in static globals reused across independent requests or resolver instances
CPP-X30|stage=3|scope=inline-half-transition|violation=do not perform state enter exit and teardown inline inside setters where mid-frame work can observe half-transitioned state
CPP-X53|stage=3|scope=borrowed-ref-double-free|violation=do not free a resource from a borrowed reference or an error path when another structure is its canonical owner and will free it during normal teardown
CPP-X69|stage=3|scope=global-interrupt-scatter|violation=do not implement interrupt or shutdown signaling as loose static flags pipes and free functions with platform branches at each use site when one owned object can encapsulate the mechanism
CPP-X70|stage=3|scope=fused-trigger-query-channel|violation=do not hand the same signal object to both observers and triggers so trigger sites reach into the mechanism and subsystem wakeups get bolted onto unrelated call sites
CPP-X71|stage=3|scope=misplaced-thread-ownership|violation=do not store a thread handle inside a subsystem that neither starts nor joins it forcing every downstream user to join it manually before destruction
CPP-X72|stage=3|scope=manual-scope-restore|violation=do not rely on callers remembering to invoke a restore or reset method after temporary mutations when a scope-bound guard can guarantee it on every exit path
CPP-X73|stage=3|scope=megafunction-init-phase|violation=do not leave long self-contained startup sequences inline in a top-level init function where their phase boundary and outcome contract stay implicit
CPP-X74|stage=3|scope=raw-handle-retry-loops|violation=do not keep raw file-descriptor pairs in globals with hand-written interrupted-call retry loops at every use site when a move-only RAII wrapper can own lifetime and error semantics once
```
