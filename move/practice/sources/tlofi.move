/// A free coin that stands in for $LOFI on the test network. It is worth nothing, and anyone can take some.
module practice::tlofi;

use sui::coin::{Self, Coin, TreasuryCap};

const HELPING: u64 = 10_000_000_000_000; // 10,000 of them, enough to try everything in the stall

public struct TLOFI has drop {}

public struct Tap has key { id: UID, cap: TreasuryCap<TLOFI> }

#[allow(deprecated_usage)]
fun init(otw: TLOFI, ctx: &mut TxContext) {
    let (cap, about) = coin::create_currency(otw, 9, b"tLOFI", b"Test LOFI", b"Free practice coin for Tidepeak on Sui's test network. Worth nothing.", option::none(), ctx);
    transfer::public_freeze_object(about);
    transfer::share_object(Tap { id: object::new(ctx), cap });
}

public fun take(tap: &mut Tap, ctx: &mut TxContext): Coin<TLOFI> { tap.cap.mint(HELPING, ctx) }
