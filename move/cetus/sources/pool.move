/// The outline of Cetus's own package, just the parts `tidepeak::wells` calls. The real code runs on Sui.
module cetus_clmm::pool;

use cetus_clmm::config::GlobalConfig;
use sui::balance::Balance;
use sui::clock::Clock;

public struct Pool<phantom A, phantom B> has key, store { id: UID }
public struct FlashSwapReceipt<phantom A, phantom B> {}

public fun flash_swap<A, B>(_config: &GlobalConfig, _pool: &mut Pool<A, B>, _a2b: bool, _by_amount_in: bool, _amount: u64, _price_limit: u128, _clock: &Clock): (Balance<A>, Balance<B>, FlashSwapReceipt<A, B>) { abort 0 }
public fun swap_pay_amount<A, B>(_receipt: &FlashSwapReceipt<A, B>): u64 { abort 0 }
public fun repay_flash_swap<A, B>(_config: &GlobalConfig, _pool: &mut Pool<A, B>, _a: Balance<A>, _b: Balance<B>, _receipt: FlashSwapReceipt<A, B>) { abort 0 }
