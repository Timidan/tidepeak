/// A free coin that stands in for USDC on the test network. It is worth nothing, and anyone can take some.
module practice::tusdc;

use sui::coin::{Self, Coin, TreasuryCap};

const HELPING: u64 = 1_000_000_000; // 1,000 of them, for filling the practice pool

public struct TUSDC has drop {}

public struct Tap has key { id: UID, cap: TreasuryCap<TUSDC> }

#[allow(deprecated_usage)]
fun init(otw: TUSDC, ctx: &mut TxContext) {
    let (cap, about) = coin::create_currency(otw, 6, b"tUSDC", b"Test USDC", b"Free practice coin for Tidepeak on Sui's test network. Worth nothing.", option::none(), ctx);
    transfer::public_freeze_object(about);
    transfer::share_object(Tap { id: object::new(ctx), cap });
}

public fun take(tap: &mut Tap, ctx: &mut TxContext): Coin<TUSDC> { tap.cap.mint(HELPING, ctx) }
