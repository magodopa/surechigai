//! プロセスで1つの Engine を置く場所。
//! Kotlin(常駐サービス)が開いた Engine を、Rust の画面側も同じものとして使う

use std::sync::{Arc, Mutex};

use crate::engine::Engine;

/// 署名鍵の作り直しで入れ替わるので Option
static SHARED: Mutex<Option<Arc<Engine>>> = Mutex::new(None);

#[uniffi::export]
pub fn share_engine(engine: Arc<Engine>) {
    *SHARED.lock().unwrap() = Some(engine);
}

/// Rust 側だけが使う。まだ共有されていなければ None
pub fn shared_engine() -> Option<Arc<Engine>> {
    SHARED.lock().unwrap().clone()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::engine::generate_secret_key;

    #[test]
    fn shared_engine_is_replaced_by_the_latest() {
        assert!(shared_engine().is_none());
        let first = Arc::new(Engine::new(generate_secret_key(), None).unwrap());
        share_engine(first.clone());
        assert!(Arc::ptr_eq(&shared_engine().unwrap(), &first));
        let second = Arc::new(Engine::new(generate_secret_key(), None).unwrap());
        share_engine(second.clone());
        assert!(Arc::ptr_eq(&shared_engine().unwrap(), &second));
    }
}
