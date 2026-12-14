use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};
use serde_bytes::ByteBuf;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Card {
    pub name: String,
    pub message: String,
    #[serde(with = "serde_bytes")]
    pub icon: Vec<u8>,
}

/// 署名対象は card のCBORバイト列そのもの。再エンコードによる差異を避けるため生バイトで持つ
#[derive(Serialize, Deserialize)]
struct Envelope {
    card: ByteBuf,
    pubkey: ByteBuf,
    sig: ByteBuf,
}

#[derive(Debug, PartialEq)]
pub enum CardError {
    Malformed,
    BadSignature,
}

/// 署名済みカードを送信用バイト列にする
pub fn encode(card: &Card, key: &SigningKey) -> Vec<u8> {
    let card = to_cbor(card);
    let sig = key.sign(&card);
    to_cbor(&Envelope {
        card: ByteBuf::from(card),
        pubkey: ByteBuf::from(key.verifying_key().to_bytes().to_vec()),
        sig: ByteBuf::from(sig.to_bytes().to_vec()),
    })
}

/// 受信バイト列を検証し、カードと送信者の公開鍵を返す
pub fn decode(bytes: &[u8]) -> Result<(Card, [u8; 32]), CardError> {
    let env: Envelope = ciborium::from_reader(bytes).map_err(|_| CardError::Malformed)?;
    let pubkey: [u8; 32] = env.pubkey[..]
        .try_into()
        .map_err(|_| CardError::Malformed)?;
    let key = VerifyingKey::from_bytes(&pubkey).map_err(|_| CardError::Malformed)?;
    let sig = Signature::from_slice(&env.sig).map_err(|_| CardError::Malformed)?;
    key.verify_strict(&env.card, &sig)
        .map_err(|_| CardError::BadSignature)?;
    let card = ciborium::from_reader(&env.card[..]).map_err(|_| CardError::Malformed)?;
    Ok((card, pubkey))
}

fn to_cbor<T: Serialize>(v: &T) -> Vec<u8> {
    let mut out = Vec::new();
    ciborium::into_writer(v, &mut out).expect("Vecへの書き込みは失敗しない");
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn key() -> SigningKey {
        SigningKey::from_bytes(&rand::random::<[u8; 32]>())
    }

    fn card() -> Card {
        Card {
            name: "たろう".into(),
            message: "よろしく".into(),
            icon: vec![1, 2, 3],
        }
    }

    #[test]
    fn roundtrip_returns_card_and_sender_pubkey() {
        let k = key();
        let bytes = encode(&card(), &k);
        let (c, pk) = decode(&bytes).unwrap();
        assert_eq!(c, card());
        assert_eq!(pk, k.verifying_key().to_bytes());
    }

    #[test]
    fn tampered_card_is_rejected() {
        let mut bytes = encode(&card(), &key());
        let last_card_byte = bytes.len() / 2;
        bytes[last_card_byte] ^= 0xff;
        assert!(decode(&bytes).is_err());
    }

    #[test]
    fn garbage_is_malformed() {
        assert_eq!(decode(&[0xff, 0x00]), Err(CardError::Malformed));
    }
}
