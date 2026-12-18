use rand::seq::IndexedRandom;

/// すれ違った相手が届けてくれる材料の id と、選ばれやすさの重み。id は画面(TypeScript)と共有している
pub const INGREDIENTS: [(&str, u32); 12] = [
    ("coffee_bean", 30),
    ("milk", 30),
    ("bread", 25),
    ("sugar", 25),
    ("strawberry", 15),
    ("egg", 15),
    ("butter", 15),
    ("tea_leaf", 15),
    ("honey", 6),
    ("chocolate", 6),
    ("vanilla", 3),
    ("matcha", 3),
];

pub fn pick_ingredient() -> &'static str {
    // 重みは正の定数なので失敗しない
    INGREDIENTS
        .choose_weighted(&mut rand::rng(), |(_, weight)| *weight)
        .unwrap()
        .0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pick_returns_an_id_from_the_catalog() {
        for _ in 0..1000 {
            let id = pick_ingredient();
            assert!(INGREDIENTS.iter().any(|(known, _)| *known == id), "{id}");
        }
    }
}
