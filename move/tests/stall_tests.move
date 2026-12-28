#[test_only]
module tidepeak::stall_tests;

use sui::coin::{Self, Coin};
use sui::kiosk;
use sui::test_scenario as ts;
use tidepeak::stall::{Self, Stall, Look};
use tidepeak::wells;

public struct PLAY has drop {}
public struct Yeti has key, store { id: UID }

const BUILDER: address = @0xb;
const BUYER: address = @0xc;
const HOLDER: address = @0xd;

/// Opens a stall that sells golden water for 3,000.
fun ready(s: &mut ts::Scenario) {
    let cap = stall::cap_for_testing(s.ctx());
    stall::open<PLAY, Yeti>(&cap, BUILDER, object::id_from_address(@0x1), object::id_from_address(@0x2), s.ctx());
    s.next_tx(BUILDER);
    let mut stall = s.take_shared<Stall<PLAY, Yeti>>();
    stall::set_price(&cap, &mut stall, b"goldWater".to_string(), 3000);
    ts::return_shared(stall);
    transfer::public_transfer(cap, BUILDER);
}

#[test]
fun a_purchase_is_split_and_the_holder_empties_the_jar() {
    let mut s = ts::begin(BUILDER);
    ready(&mut s);

    s.next_tx(HOLDER);
    let (mut kiosk, cap) = kiosk::new(s.ctx());
    let yeti = Yeti { id: object::new(s.ctx()) };
    let id = object::id(&yeti);
    kiosk.place(&cap, yeti);

    s.next_tx(BUYER);
    let mut stall = s.take_shared<Stall<PLAY, Yeti>>();
    let pay = coin::mint_for_testing<PLAY>(3000, s.ctx());
    let flow = stall.buy(b"goldWater".to_string(), id, pay, s.ctx());
    wells::send(flow, s.ctx());
    let tip = coin::mint_for_testing<PLAY>(50, s.ctx());
    stall.cheer(id, tip, s.ctx());

    s.next_tx(HOLDER);
    let wells = s.take_from_address<Coin<PLAY>>(wells::foundation());
    let builders = s.take_from_address<Coin<PLAY>>(BUILDER);
    assert!(wells.value() == 1500 && builders.value() == 1050 && stall.jar(id) == 500);
    let tips = stall.claim(&mut kiosk, &cap, id, s.ctx());
    assert!(tips.value() == 500 && stall.jar(id) == 0);
    assert!(ts::has_most_recent_for_address<Look>(BUYER));

    ts::return_to_address(wells::foundation(), wells);
    ts::return_to_address(BUILDER, builders);
    ts::return_shared(stall);
    transfer::public_transfer(tips, HOLDER);
    transfer::public_transfer(cap, HOLDER);
    std::unit_test::destroy(kiosk);
    s.end();
}

#[test, expected_failure(abort_code = stall::ENotInKiosk)]
fun nobody_else_can_empty_a_jar() {
    let mut s = ts::begin(BUILDER);
    ready(&mut s);
    s.next_tx(BUYER);
    let mut stall = s.take_shared<Stall<PLAY, Yeti>>();
    let id = object::id_from_address(@0x5e);
    let tip = coin::mint_for_testing<PLAY>(50, s.ctx());
    stall.cheer(id, tip, s.ctx());
    let (mut kiosk, cap) = kiosk::new(s.ctx());
    let tips = stall.claim(&mut kiosk, &cap, id, s.ctx());
    transfer::public_transfer(tips, BUYER);
    transfer::public_transfer(cap, BUYER);
    transfer::public_share_object(kiosk);
    ts::return_shared(stall);
    s.end();
}
