# C++ State-Outcome Modeling Leaf

## KERNELS

```text
CPP-K19|stage=2|scope=explicit-result-channels|kernel=model identifiers metadata and auxiliary outputs as explicit return or callback data instead of globals or side-band registers
CPP-K20|stage=2|scope=check-only-load-mode|kernel=give untrusted persistence formats a check-only load mode for validation without instantiating live runtime state
CPP-K21|stage=2|scope=category-indexed-quantities|kernel=represent per-category quantities as arrays or maps keyed by category instead of fixed numbered slots when the category set can grow
CPP-K49|stage=2|scope=probe-result-channel|kernel=for best-effort metadata or diagnostics probes return explicit value-or-error results so callers can handle one probe failure locally and continue the wider scan
CPP-K50|stage=2|scope=nullable-observation-fields|kernel=when diagnostic or probe fields can be unavailable represent that state explicitly with nullable or unknown outputs instead of coercing it to false zero or empty values
CPP-K51|stage=2|scope=exclusive-payload-variant|kernel=model mutually exclusive payload shapes as a tagged union with per-case visitors instead of one record that stores inactive branches and manual skip bookkeeping
CPP-K52|stage=2|scope=state-tag-equality|kernel=when one abstraction has multiple internal state representations carry the representation tag through equality hashing and cache keys so distinct states cannot alias
CPP-K64|stage=2|scope=disposition-typed-failure|kernel=type validation failures by disposition such as terminal versus reconsiderable-in-another-context versus never-attempted so rejection caching and retry policy can discriminate without parsing reason strings
CPP-K65|stage=2|scope=interrupted-not-success|kernel=model interruption of a long-running check as its own result outcome so callers never confuse aborted-early with fully verified
CPP-K66|stage=2|scope=explicit-value-or-error|kernel=return operation outcomes as an explicit value-or-error result type where success is the default state instead of an optional whose engaged value means failure
CPP-K67|stage=2|scope=per-item-result-processing|kernel=process per-item results even when the aggregate operation failed and treat a missing per-item result as an ordinary case rather than an asserted invariant
CPP-K68|stage=2|scope=result-carries-diagnostics|kernel=put the failure's diagnostic detail such as the offending item identity and measured-versus-allowed values into the structured result object instead of leaving it only in log output
```

## EXCLUDES

```text
CPP-X19|stage=2|scope=global-result-sidechannels|violation=do not hide secondary results in globals or out-of-band registers when they can be explicit return or callback data
CPP-X20|stage=2|scope=validation-through-full-load|violation=do not require a full runtime load or crash on malformed data just to verify whether persisted state is readable
CPP-X21|stage=2|scope=fixed-multislot-acceptance|violation=do not model extensible category data as hardcoded fields or numbered slots that require special cases for each new type
CPP-X49|stage=2|scope=throwing-probe-control-flow|violation=do not make optional metadata or diagnostics probes signal routine unavailability only by throwing and abort a wider scan that could continue with partial results
CPP-X50|stage=2|scope=defaulted-unknown-fields|violation=do not collapse unavailable diagnostic fields into ordinary false zero or empty values that look like real observations
CPP-X51|stage=2|scope=baggy-payload-struct|violation=do not pack mutually exclusive payload layouts into one struct with inactive fields skip counters or branch-specific bookkeeping
CPP-X52|stage=2|scope=variant-blind-equality|violation=do not treat distinct state representations as equal just because their function name parameters or payload types match
CPP-X64|stage=2|scope=one-bucket-failure|violation=do not collapse failures with different dispositions into one result category when later layers must treat terminal reconsiderable and unattempted cases differently
CPP-X65|stage=2|scope=interrupt-reported-success|violation=do not return the success outcome when shutdown or cancellation stopped a verification or scan before completion
CPP-X66|stage=2|scope=inverted-error-optional|violation=do not encode failure as an engaged optional error value with success as the empty state because the inverted polarity hides the outcome contract from callers
CPP-X67|stage=2|scope=aggregate-failure-shortcircuit|violation=do not skip per-item outcome handling because a container-level status failed nor assert every item has a result when partial evaluation is possible
CPP-X68|stage=2|scope=log-only-diagnostics|violation=do not emit actionable failure detail only to logs while the structured result carries just a coarse category when the caller needs the detail to act
```
