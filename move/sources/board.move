/// The daily tide's ten best. A score only counts once the referee has replayed the whole run,
/// tap by tap, and sealed the result it got.
module tidepeak::board;

use std::string::String;
use sui::bcs;
use sui::ed25519;
use sui::event;
use sui::table::{Self, Table};
use tidepeak::stall::OwnerCap;

const PLACES: u64 = 10;

#[error]
const EBadSeal: vector<u8> = b"The referee hasn't sealed this score";

public struct Board has key {
    id: UID,
    /// The referee's public key.
    referee: vector<u8>,
    days: Table<String, vector<Row>>,
}

/// `run` is where the replay is kept on Walrus, so anyone can fetch it and play it back.
public struct Row has copy, drop, store { player: address, score: u64, run: vector<u8> }

public struct Posted has copy, drop { day: String, player: address, score: u64, run: vector<u8> }

public fun open(_: &OwnerCap, referee: vector<u8>, ctx: &mut TxContext) {
    transfer::share_object(Board { id: object::new(ctx), referee, days: table::new(ctx) });
}

public fun set_referee(_: &OwnerCap, board: &mut Board, referee: vector<u8>) { board.referee = referee; }

/// The seal covers this board, the day, the player, the score and the run, so it fits nobody else's.
public fun post(board: &mut Board, day: String, score: u64, run: vector<u8>, seal: vector<u8>, ctx: &TxContext) {
    let player = ctx.sender();
    let mut said = object::id_bytes(board);
    said.append(bcs::to_bytes(&day));
    said.append(bcs::to_bytes(&player));
    said.append(bcs::to_bytes(&score));
    said.append(bcs::to_bytes(&run));
    assert!(ed25519::ed25519_verify(&seal, &board.referee, &said), EBadSeal);
    event::emit(Posted { day, player, score, run });
    if (!board.days.contains(day)) board.days.add(day, vector[]);
    place(board.days.borrow_mut(day), Row { player, score, run });
}

public fun best(board: &Board, day: String): vector<Row> {
    if (board.days.contains(day)) *board.days.borrow(day) else vector[]
}

/// Keeps the list in order, one row a player, ten at most.
fun place(rows: &mut vector<Row>, row: Row) {
    let (mut i, mut old) = (0, rows.length());
    while (i < rows.length()) { if (rows[i].player == row.player) old = i; i = i + 1; };
    if (old < rows.length()) {
        if (rows[old].score >= row.score) return;
        rows.remove(old);
    };
    let mut at = 0;
    while (at < rows.length() && rows[at].score >= row.score) at = at + 1;
    rows.insert(row, at);
    if (rows.length() > PLACES) { rows.pop_back(); };
}

#[test]
fun keeps_the_ten_best_and_one_row_a_player() {
    let mut rows = vector[];
    let players = vector[@0x1, @0x2, @0x3, @0x4, @0x5, @0x6, @0x7, @0x8, @0x9, @0xa, @0xb, @0xc];
    let mut i = 0;
    while (i < 12) { place(&mut rows, Row { player: players[i], score: 100 + i, run: b"" }); i = i + 1; };
    assert!(rows.length() == 10 && rows[0].score == 111 && rows[9].score == 102);
    place(&mut rows, Row { player: @0x3, score: 500, run: b"" });
    place(&mut rows, Row { player: @0x3, score: 4, run: b"" });
    assert!(rows.length() == 10 && rows[0].player == @0x3 && rows[0].score == 500 && rows[9].score == 103);
}

#[test, expected_failure(abort_code = EBadSeal)]
fun turns_away_a_score_nobody_sealed() {
    let mut ctx = tx_context::dummy();
    let mut board = Board { id: object::new(&mut ctx), referee: x"d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", days: table::new(&mut ctx) };
    let mut seal = vector[];
    64u64.do!(|_| seal.push_back(0u8));
    board.post(b"2026-12-28".to_string(), 99999, b"", seal, &ctx);
    transfer::share_object(board);
}
