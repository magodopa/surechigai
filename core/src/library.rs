//! ミニゲーム「書庫のさがしもの」。
//! 書庫の本を調べてしおりをため、道具と施設を買って調べる力を強くする。
//! すれちがった人は手伝いの人になる。

pub mod game;
pub mod play;
pub mod report;
pub mod rules;
mod session;
pub mod shop;
pub mod view;

#[cfg(test)]
mod pace_tests;
