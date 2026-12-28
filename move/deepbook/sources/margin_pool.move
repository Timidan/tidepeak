/// Outline of DeepBook Margin's lending pool: only what the Warm Spring calls. The real code is what runs.
module deepbook_margin::margin_pool;

use deepbook_margin::margin_registry::MarginRegistry;
use sui::clock::Clock;
use sui::coin::Coin;

public struct MarginPool<phantom Asset> has key, store { id: UID }
public struct SupplierCap has key, store { id: UID }

public fun mint_supplier_cap(_: &MarginRegistry, _: &Clock, _: &mut TxContext): SupplierCap { abort 0 }
public fun supply<Asset>(_: &mut MarginPool<Asset>, _: &MarginRegistry, _: &SupplierCap, _: Coin<Asset>, _: Option<ID>, _: &Clock): u64 { abort 0 }
public fun withdraw<Asset>(_: &mut MarginPool<Asset>, _: &MarginRegistry, _: &SupplierCap, _: Option<u64>, _: &Clock, _: &mut TxContext): Coin<Asset> { abort 0 }
public fun user_supply_amount<Asset>(_: &MarginPool<Asset>, _: ID, _: &Clock): u64 { abort 0 }
