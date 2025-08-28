use starknet::{ContractAddress};

// === Breakout (Brick Breaker) ===
// Clear bricks with a ball and paddle. Contract records last score, best score, and last level reached.

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct PlayerBreakout {
    #[key]
    pub player: ContractAddress,
    pub last_score: u32,
    pub best_score: u32,
    pub last_level: u32,
}

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct BreakoutSession {
    #[key]
    pub player: ContractAddress,
    pub rows: u32,
    pub cols: u32,
    pub level: u32,
    pub active: bool,
}
