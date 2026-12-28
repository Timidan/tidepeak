/// The Warm Spring. Coins parked in it are lent out on DeepBook Margin. What the borrowers pay goes to the wells
/// and to one yeti's tip jar, and the coins themselves stay the player's.
///
/// A spring is owned by its player, so nobody else can touch it, us included. `release` hands back DeepBook's own
/// key without calling DeepBook, so a new version of DeepBook can never lock anybody's coins in here.
module tidepeak::spring;

use deepbook_margin::margin_pool::{Self, MarginPool, SupplierCap};
use deepbook_margin::margin_registry::MarginRegistry;
use sui::clock::Clock;
use sui::coin::Coin;
use sui::event;
use tidepeak::stall::{OwnerCap, Stall};
use tidepeak::wells;

/// The yeti's part of the interest, in hundredths. The wells get the rest.
const YETI: u64 = 20;

#[error]
const ETooMuch: vector<u8> = b"There isn't that much of yours in the spring";
#[error]
const ENothingYet: vector<u8> = b"The spring hasn't earned enough to send yet";
#[error]
const EShort: vector<u8> = b"Sending this would touch the player's own coins";

/// What every spring in one coin has sent so far.
public struct Village<phantom T> has key { id: UID, wells: u64, yetis: u64 }

/// `parked` is what the player put in and hasn't taken out. Anything above it is interest.
public struct Spring<phantom T> has key { id: UID, cap: SupplierCap, parked: u64, yeti: ID }

public struct Parked<phantom T> has copy, drop { spring: ID, amount: u64, parked: u64 }
public struct Taken<phantom T> has copy, drop { spring: ID, amount: u64, parked: u64 }
public struct Sent<phantom T> has copy, drop { spring: ID, yeti: ID, wells: u64, tip: u64 }

public fun open<T>(_: &OwnerCap, ctx: &mut TxContext) {
    transfer::share_object(Village<T> { id: object::new(ctx), wells: 0, yetis: 0 });
}

/// A new spring for the sender, with `yeti` beside it.
public fun dig<T>(registry: &MarginRegistry, yeti: ID, clock: &Clock, ctx: &mut TxContext): Spring<T> {
    Spring { id: object::new(ctx), cap: margin_pool::mint_supplier_cap(registry, clock, ctx), parked: 0, yeti }
}

public fun keep<T>(spring: Spring<T>, ctx: &TxContext) { transfer::transfer(spring, ctx.sender()); }

public fun sit<T>(spring: &mut Spring<T>, yeti: ID) { spring.yeti = yeti; }

public fun park<T>(spring: &mut Spring<T>, pool: &mut MarginPool<T>, registry: &MarginRegistry, coins: Coin<T>, clock: &Clock) {
    let amount = coins.value();
    pool.supply(registry, &spring.cap, coins, option::none(), clock);
    spring.parked = spring.parked + amount;
    event::emit(Parked<T> { spring: object::id(spring), amount, parked: spring.parked });
}

/// Gives back up to what was parked. DeepBook refuses when the pool is lent out, and then the player can take less or wait.
public fun take<T>(spring: &mut Spring<T>, pool: &mut MarginPool<T>, registry: &MarginRegistry, amount: u64, clock: &Clock, ctx: &mut TxContext): Coin<T> {
    assert!(amount <= spring.parked, ETooMuch);
    // DeepBook rounds in the pool's favour, so the last coin out can be a hair short of what went in.
    let out = amount.min(spring.worth(pool, clock));
    let coins = pool.withdraw(registry, &spring.cap, option::some(out), clock, ctx);
    spring.parked = spring.parked - amount;
    event::emit(Taken<T> { spring: object::id(spring), amount: coins.value(), parked: spring.parked });
    coins
}

/// Sends what the spring has earned: 80 in 100 to the wells, 20 to the jar of the yeti beside it. Never touches what was parked.
public fun send<T, Y>(spring: &mut Spring<T>, village: &mut Village<T>, pool: &mut MarginPool<T>, registry: &MarginRegistry, jars: &mut Stall<T, Y>, clock: &Clock, ctx: &mut TxContext) {
    let earned = spring.earned(pool, clock);
    assert!(earned > 0, ENothingYet);
    let mut coins = pool.withdraw(registry, &spring.cap, option::some(earned), clock, ctx);
    assert!(spring.worth(pool, clock) >= spring.parked, EShort);
    let tip = earned * YETI / 100;
    if (tip > 0) jars.cheer(spring.yeti, coins.split(tip, ctx), ctx);
    village.wells = village.wells + earned - tip;
    village.yetis = village.yetis + tip;
    event::emit(Sent<T> { spring: object::id(spring), yeti: spring.yeti, wells: earned - tip, tip });
    transfer::public_transfer(coins, wells::foundation());
}

/// Fills in the spring and hands its player DeepBook's own key to whatever is still inside.
public fun release<T>(spring: Spring<T>): SupplierCap {
    let Spring { id, cap, .. } = spring;
    id.delete();
    cap
}

public fun parked<T>(spring: &Spring<T>): u64 { spring.parked }

/// What DeepBook would pay out for everything in the spring now.
public fun worth<T>(spring: &Spring<T>, pool: &MarginPool<T>, clock: &Clock): u64 {
    pool.user_supply_amount(object::id(&spring.cap), clock)
}

/// Interest that can be sent, less a crumb that stays behind so DeepBook's rounding never reaches what was parked.
public fun earned<T>(spring: &Spring<T>, pool: &MarginPool<T>, clock: &Clock): u64 {
    let (worth, kept) = (spring.worth(pool, clock), spring.parked + crumb(spring.parked));
    if (worth > kept) worth - kept else 0
}

/// DeepBook rounds shares at nine decimals, so the crumb grows with the amount.
fun crumb(parked: u64): u64 { 3 + parked / 250_000_000 }
