/// A stand-in for a Mystic Yeti, so a tip jar can be emptied by its holder on the test network too.
module practice::yeti;

public struct Yeti has key, store { id: UID, number: u64 }

public fun adopt(number: u64, ctx: &mut TxContext): Yeti { Yeti { id: object::new(ctx), number } }
