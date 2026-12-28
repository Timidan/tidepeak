/// Where the wells' half goes. It is swapped to USDC on Cetus and lands with the Lofi Foundation,
/// which digs water wells, before the purchase is over. Nobody holds it in between.
module tidepeak::wells;

use cetus_clmm::config::GlobalConfig;
use cetus_clmm::pool::{Self, Pool};
use sui::balance;
use sui::clock::Clock;
use sui::coin;
use sui::event;
use tidepeak::stall::Pour;

/// The address on the Foundation's own donation page, donate.lofifoundation.com.
const FOUNDATION: address = @0xb1a99b2135e594ed62506352a79362a146dda11398cacb187cb42533b66ce69c;
/// Cetus's own ends of the price scale.
const LOWEST: u128 = 4295048016;
const HIGHEST: u128 = 79226673515401279992447579055;

#[error]
const EWrongPool: vector<u8> = b"The swap has to go through the two pools written on the stall";
#[error]
const EPoolTooThin: vector<u8> = b"The pool can't take the whole amount";
#[error]
const EPriceMoved: vector<u8> = b"The wells would get less than the buyer was shown";

public struct Poured has copy, drop { usdc: u64 }
public struct Sent has copy, drop { amount: u64 }

/// $LOFI (`L`) to SUI (`S`) in the first pool, then SUI to USDC (`U`) in the second.
/// `least` is the smallest amount of USDC the buyer was told the wells would get.
public fun pour<L, S, U>(flow: Pour<L>, config: &GlobalConfig, first: &mut Pool<L, S>, second: &mut Pool<U, S>, least: u64, clock: &Clock, ctx: &mut TxContext) {
    let (half, a, b) = flow.release();
    assert!(object::id(first) == a && object::id(second) == b, EWrongPool);
    let (none, sui, bill) = pool::flash_swap(config, first, true, true, half.value(), LOWEST, clock);
    none.destroy_zero();
    assert!(bill.swap_pay_amount() == half.value(), EPoolTooThin);
    pool::repay_flash_swap(config, first, half, balance::zero(), bill);

    let (usdc, none, bill) = pool::flash_swap(config, second, false, true, sui.value(), HIGHEST, clock);
    none.destroy_zero();
    assert!(bill.swap_pay_amount() == sui.value(), EPoolTooThin);
    pool::repay_flash_swap(config, second, balance::zero(), sui, bill);

    assert!(usdc.value() >= least, EPriceMoved);
    event::emit(Poured { usdc: usdc.value() });
    transfer::public_transfer(coin::from_balance(usdc, ctx), FOUNDATION);
}

/// The same half sent on without a swap, for a network or a day without those pools. The Foundation still gets all of it.
public fun send<L>(flow: Pour<L>, ctx: &mut TxContext) {
    let (half, _, _) = flow.release();
    event::emit(Sent { amount: half.value() });
    transfer::public_transfer(coin::from_balance(half, ctx), FOUNDATION);
}

public fun foundation(): address { FOUNDATION }
