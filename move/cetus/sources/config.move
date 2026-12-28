/// The outline of Cetus's own package, just the parts `tidepeak::wells` calls. The real code runs on Sui.
module cetus_clmm::config;

public struct GlobalConfig has key, store { id: UID }
