use dojo_starter::models::*;

// Interface for the Breakout game
#[starknet::interface]
pub trait IActions<T> {
    fn start_game(ref self: T, rows: u32, cols: u32, level: u32);
    fn submit_score(ref self: T, score: u32, level: u32);
}

// dojo decorator
#[dojo::contract]
pub mod actions {
    use super::IActions;
    use starknet::{ContractAddress, get_caller_address};
    use dojo_starter::models::{PlayerBreakout, BreakoutSession};

    use dojo::model::ModelStorage;
    use dojo::event::EventStorage;

    const MIN_R: u32 = 2_u32;
    const MAX_R: u32 = 10_u32;
    const MIN_C: u32 = 4_u32;
    const MAX_C: u32 = 16_u32;

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct GameStarted {
        #[key]
        pub player: ContractAddress,
        pub rows: u32,
        pub cols: u32,
        pub level: u32,
    }

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct ScoreSubmitted {
        #[key]
        pub player: ContractAddress,
        pub score: u32,
        pub best_score: u32,
        pub level: u32,
    }

    #[abi(embed_v0)]
    impl ActionsImpl of IActions<ContractState> {
        fn start_game(ref self: ContractState, mut rows: u32, mut cols: u32, level: u32) {
            let mut world = self.world_default();
            let player = get_caller_address();

            if rows < MIN_R { rows = MIN_R; }
            if rows > MAX_R { rows = MAX_R; }
            if cols < MIN_C { cols = MIN_C; }
            if cols > MAX_C { cols = MAX_C; }

            let session = BreakoutSession { player, rows, cols, level, active: true };
            world.write_model(@session);

            let stats: PlayerBreakout = world.read_model(player);
            if stats.player != player {
                let init = PlayerBreakout { player, last_score: 0_u32, best_score: 0_u32, last_level: 0_u32 };
                world.write_model(@init);
            }

            world.emit_event(@GameStarted { player, rows, cols, level });
        }

        fn submit_score(ref self: ContractState, score: u32, level: u32) {
            let mut world = self.world_default();
            let player = get_caller_address();

            let mut session: BreakoutSession = world.read_model(player);
            if !session.active { return; }
            session.active = false;
            world.write_model(@session);

            let mut stats: PlayerBreakout = world.read_model(player);
            if stats.player != player {
                stats = PlayerBreakout { player, last_score: score, best_score: score, last_level: level };
            } else {
                stats.last_score = score;
                stats.last_level = level;
                if score > stats.best_score { stats.best_score = score; }
            }
            world.write_model(@stats);

            world.emit_event(@ScoreSubmitted { player, score, best_score: stats.best_score, level });
        }
    }

    #[generate_trait]
    impl InternalImpl of InternalTrait {
        /// Use the default namespace "dojo_starter".
        fn world_default(self: @ContractState) -> dojo::world::WorldStorage {
            self.world(@"dojo_starter")
        }
    }
}
