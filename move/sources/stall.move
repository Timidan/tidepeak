/// The stall in the bathhouse village. $LOFI buys looks here, and never strength in a fight.
/// Every purchase is shared out in the same transaction: half to the Lofi Foundation's water wells,
/// 35 in 100 to the builders, 15 in 100 to the tip jar of a real Mystic Yeti the buyer picks.
module tidepeak::stall;

use std::string::String;
use sui::balance::Balance;
use sui::coin::{Self, Coin};
use sui::event;
use sui::kiosk::{Kiosk, KioskOwnerCap};
use sui::table::{Self, Table};
use sui::vec_map::{Self, VecMap};

const BUILDERS: u64 = 35;
const TIP: u64 = 15;

#[error]
const ENotForSale: vector<u8> = b"The stall doesn't sell that";
#[error]
const EWrongPrice: vector<u8> = b"The payment isn't the price on the sign";
#[error]
const ENotYourKiosk: vector<u8> = b"This kiosk belongs to somebody else";
#[error]
const ENotInKiosk: vector<u8> = b"That yeti isn't in this kiosk";
#[error]
const ENotAYeti: vector<u8> = b"Only a yeti has a tip jar";
#[error]
const EJarEmpty: vector<u8> = b"Nobody has tipped that yeti yet";

/// Held by the builders. It opens stalls and sets prices. No call here lets it change the split or take from a jar.
public struct OwnerCap has key, store { id: UID }

/// `P` is the coin the stall takes and `Y` the yetis with tip jars: $LOFI and Mystic Yetis on the main network, stand-ins on a test one.
public struct Stall<phantom P, phantom Y> has key {
    id: UID,
    prices: VecMap<String, u64>,
    /// One jar for each yeti, by its object ID. A jar follows the yeti when it is sold.
    jars: Table<ID, Balance<P>>,
    builders: address,
    /// The two pools the wells' half is swapped through. Written down when the stall opens and never changed,
    /// so neither a buyer nor the builders can send it another way.
    first: ID,
    second: ID,
}

/// Something bought. It can't be sold on, and it changes how the game looks and nothing else.
public struct Look has key { id: UID, name: String }

/// The wells' half on its way. It can't be kept or dropped, so a purchase only goes through
/// when `tidepeak::wells` has sent it on in the same transaction.
public struct Pour<phantom P> { half: Balance<P>, first: ID, second: ID }

public struct Bought has copy, drop { name: String, buyer: address, yeti: ID, wells: u64, builders: u64, tip: u64 }
public struct Cheered has copy, drop { yeti: ID, from: address, tip: u64 }
public struct Emptied has copy, drop { yeti: ID, holder: address, tips: u64 }

fun init(ctx: &mut TxContext) {
    transfer::transfer(OwnerCap { id: object::new(ctx) }, ctx.sender());
}

public fun open<P, Y>(_: &OwnerCap, builders: address, first: ID, second: ID, ctx: &mut TxContext) {
    transfer::share_object(Stall<P, Y> { id: object::new(ctx), prices: vec_map::empty(), jars: table::new(ctx), builders, first, second });
}

public fun set_price<P, Y>(_: &OwnerCap, stall: &mut Stall<P, Y>, name: String, price: u64) {
    if (stall.prices.contains(&name)) { stall.prices.remove(&name); };
    stall.prices.insert(name, price);
}

/// Buys a look. The jar of `yeti` gets the tip.
public fun buy<P, Y>(stall: &mut Stall<P, Y>, name: String, yeti: ID, pay: Coin<P>, ctx: &mut TxContext): Pour<P> {
    assert!(stall.prices.contains(&name), ENotForSale);
    let price = *stall.prices.get(&name);
    assert!(pay.value() == price, EWrongPrice);
    let mut half = pay.into_balance();
    let builders = half.split(price * BUILDERS / 100);
    let tip = half.split(price * TIP / 100);
    event::emit(Bought { name, buyer: ctx.sender(), yeti, wells: half.value(), builders: builders.value(), tip: tip.value() });
    transfer::public_transfer(coin::from_balance(builders, ctx), stall.builders);
    stall.fill(yeti, tip);
    transfer::transfer(Look { id: object::new(ctx), name }, ctx.sender());
    Pour { half, first: stall.first, second: stall.second }
}

/// A tip for a yeti you have met. All of it goes into that yeti's jar.
public fun cheer<P, Y>(stall: &mut Stall<P, Y>, yeti: ID, tip: Coin<P>, ctx: &TxContext) {
    event::emit(Cheered { yeti, from: ctx.sender(), tip: tip.value() });
    stall.fill(yeti, tip.into_balance());
}

/// Empties a yeti's jar for whoever holds the yeti. It never leaves its kiosk.
public fun claim<P, Y: key + store>(stall: &mut Stall<P, Y>, kiosk: &mut Kiosk, cap: &KioskOwnerCap, yeti: ID, ctx: &mut TxContext): Coin<P> {
    assert!(kiosk.has_access(cap), ENotYourKiosk);
    assert!(kiosk.has_item(yeti), ENotInKiosk);
    assert!(kiosk.has_item_with_type<Y>(yeti), ENotAYeti);
    assert!(stall.jars.contains(yeti), EJarEmpty);
    let tips = stall.jars.remove(yeti);
    event::emit(Emptied { yeti, holder: ctx.sender(), tips: tips.value() });
    coin::from_balance(tips, ctx)
}

public fun price<P, Y>(stall: &Stall<P, Y>, name: String): u64 { *stall.prices.get(&name) }

public fun jar<P, Y>(stall: &Stall<P, Y>, yeti: ID): u64 {
    if (stall.jars.contains(yeti)) stall.jars.borrow(yeti).value() else 0
}

public(package) fun release<P>(pour: Pour<P>): (Balance<P>, ID, ID) {
    let Pour { half, first, second } = pour;
    (half, first, second)
}

fun fill<P, Y>(stall: &mut Stall<P, Y>, yeti: ID, tip: Balance<P>) {
    if (stall.jars.contains(yeti)) { stall.jars.borrow_mut(yeti).join(tip); } else stall.jars.add(yeti, tip);
}

#[test_only]
public fun cap_for_testing(ctx: &mut TxContext): OwnerCap { OwnerCap { id: object::new(ctx) } }
