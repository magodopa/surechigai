//! ミニゲーム「書庫のさがしもの」。
//! 書庫の本を調べてしおりをため、道具と施設を買って調べる力を強くする。
//! すれちがった人は手伝いの人になる。

pub mod game;
pub mod play;
pub mod rules;
pub mod shop;

#[cfg(test)]
mod pace_tests;
