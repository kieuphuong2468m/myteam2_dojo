#[cfg(test)]
mod tests {
    use dojo_cairo_test::WorldStorageTestTrait;
    use dojo::model::{ModelStorage, ModelStorageTest};
    use dojo::world::WorldStorageTrait;
    use dojo_cairo_test::{
        spawn_test_world, NamespaceDef, TestResource, ContractDefTrait, ContractDef,
    };

    use dojo_starter::systems::actions::{actions, IActionsDispatcher, IActionsDispatcherTrait};
    use dojo_starter::models::{PlayerBreakout, m_PlayerBreakout, BreakoutSession, m_BreakoutSession};

    fn namespace_def() -> NamespaceDef {
        let ndef = NamespaceDef {
            namespace: "dojo_starter",
            resources: [
                TestResource::Model(m_PlayerBreakout::TEST_CLASS_HASH),
                TestResource::Model(m_BreakoutSession::TEST_CLASS_HASH),
                TestResource::Event(actions::e_GameStarted::TEST_CLASS_HASH),
                TestResource::Event(actions::e_ScoreSubmitted::TEST_CLASS_HASH),
                TestResource::Contract(actions::TEST_CLASS_HASH),
            ]
                .span(),
        };

        ndef
    }

    fn contract_defs() -> Span<ContractDef> {
        [
            ContractDefTrait::new(@"dojo_starter", @"actions")
                .with_writer_of([dojo::utils::bytearray_hash(@"dojo_starter")].span())
        ]
            .span()
    }

    #[test]
    fn test_world_compiles_and_registers() {
        // Initialize test environment
        let caller = starknet::contract_address_const::<0x0>();
        let ndef = namespace_def();

        // Register the resources.
        let mut world = spawn_test_world([ndef].span());

        // Ensures permissions and initializations are synced.
        world.sync_perms_and_inits(contract_defs());

        // Reading default models should not panic
    let stats: PlayerBreakout = world.read_model(caller);
    assert(stats.best_score == 0, 'unexpected default best score');
    let session: BreakoutSession = world.read_model(caller);
    assert(!session.active, 'Breakout session should be inactive by default');
    }

    #[test]
    #[available_gas(30000000)]
    fn test_flow_start_and_submit() {
        let caller = starknet::contract_address_const::<0x0>();

        let ndef = namespace_def();
        let mut world = spawn_test_world([ndef].span());
        world.sync_perms_and_inits(contract_defs());

        let (contract_address, _) = world.dns(@"actions").unwrap();
        let actions_system = IActionsDispatcher { contract_address };

    actions_system.start_game(4_u32, 10_u32, 1_u32);
    actions_system.submit_score(12345_u32, 2_u32);

    let stats: PlayerBreakout = world.read_model(caller);
    assert(stats.last_score == 12345, 'last score matches');
    assert(stats.best_score >= 12345, 'best score updated');
    assert(stats.last_level == 2, 'level recorded');
    }
}
