# C++ Concurrency Leaf

## KERNELS

```text
CPP-K02|stage=1|scope=barrier-semantic-level|kernel=express cross-thread visibility through C++ memory ordering at the weakest strength that preserves the invariant
CPP-K14|stage=1|scope=ordered-stream-preservation|kernel=preserve per-stream ordering when downstream stages depend on each input stream remaining individually ordered
CPP-K55|stage=1|scope=guard-scoped-lending|kernel=lend mutex-guarded state to consumers through a callback that runs inside the lock scope instead of returning references that outlive the guard
CPP-K56|stage=1|scope=flag-data-joint-guard|kernel=guard a readiness or state flag with the same lock as the data it describes and update both in one critical section so the flag can never contradict the data
CPP-K58|stage=1|scope=lock-layer-split|kernel=split lock-protected classes into public lock-acquiring wrappers and private annotated lock-held helpers so the lock is taken once at the boundary and re-entrancy stays visible to static analysis
CPP-K59|stage=1|scope=cv-predicate-wait|kernel=express condition-variable waits in predicate form with the wake and interrupt conditions evaluated inside the predicate under the lock instead of hand-rolled tick loops with manual deadline arithmetic
CPP-K60|stage=1|scope=minimal-sync-strength|kernel=match synchronization strength to the data's real sharing and invariants demoting a dedicated mutex to an atomic for isolated scalars and dropping atomics once access becomes single-threaded again
CPP-K62|stage=1|scope=annotated-scoped-lock|kernel=implement scoped-lock guards as an RAII lock member acquired at construction and released at destruction with capability annotations so thread-safety analysis can verify the pairing
CPP-K27|stage=3|scope=single-writer-claim|kernel=gate shared metadata mutation and one-time publication behind an explicit single-writer claim and keep followers read-only until ownership is established
CPP-K57|stage=3|scope=interrupt-latch-reentry|kernel=keep the interrupt or stopping flag latched for the entire stop sequence and reject concurrent restart until all workers have fully exited
CPP-K61|stage=3|scope=register-before-handshake|kernel=publish a shared entity into its canonical registry before initiating any handshake whose responses are cross-checked against that registry so concurrent lookups cannot miss it
CPP-K63|stage=3|scope=guarded-copy-ref-hold|kernel=wrap copy-under-lock plus per-element reference acquisition of a shared collection in one scoped snapshot object that releases the references automatically on destruction
```

## EXCLUDES

```text
CPP-X02|stage=1|scope=compiler-barrier-as-fence|violation=do not substitute compiler-specific fences or volatile for C++ memory-model ordering when cross-thread visibility matters
CPP-X14|stage=1|scope=order-breaking-narrowing|violation=do not narrow or concatenate individually sorted streams when later stages depend on per-stream ordering being preserved
CPP-X55|stage=1|scope=escaped-guard-reference|violation=do not return references or pointers to mutex-guarded state that callers can keep using after the protecting lock has been released
CPP-X56|stage=1|scope=detached-atomic-flag|violation=do not track the state of locked data in a detached flag updated outside the critical section because it can end up describing a state the data no longer has
CPP-X58|stage=1|scope=recursive-lock-reliance|violation=do not let internal helpers silently rely on recursive locking when a wrapper plus lock-held-helper split makes acquisition points explicit and statically checkable
CPP-X59|stage=1|scope=polled-interrupt-loop|violation=do not poll an interrupt flag on a fixed tick inside a manual wait loop with hand-computed deadlines when the predicate overload re-checks the full wake condition atomically under the lock
CPP-X60|stage=1|scope=over-strong-synchronization|violation=do not guard data with stronger synchronization than its sharing requires whether a mutex around a lone counter or atomics left in place after access became thread-confined
CPP-X62|stage=1|scope=manual-enter-leave-lock|violation=do not pair manual critical-section enter and leave calls across a constructor and destructor because early exits break the pairing and analyzers cannot see it
CPP-X27|stage=3|scope=implicit-writer-ownership|violation=do not rely on implicit ordering or role assumptions to let multiple writers touch shared state before exclusive ownership is confirmed
CPP-X57|stage=3|scope=early-interrupt-reset|violation=do not reset the interrupt flag at the start of a restart while a stop sequence is still joining workers because a mid-stop restart can strand running workers and deadlock
CPP-X61|stage=3|scope=unregistered-announcement|violation=do not initiate a handshake or announcement for an entity before it is discoverable in the shared registry that detection and validation logic cross-references
CPP-X63|stage=3|scope=hand-paired-ref-release|violation=do not hand-pair reference acquisition and release blocks around a copied shared collection's usage region because early returns and exceptions strand the references
```
