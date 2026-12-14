pub const HEADER_LEN: usize = 4;

#[derive(Debug, PartialEq)]
pub enum ChunkError {
    Malformed,
    TotalMismatch,
}

/// 各断片(ヘッダ込み)が mtu バイト以内になるよう data を分割する。mtu はヘッダより大きいこと
pub fn split(data: &[u8], mtu: usize) -> Vec<Vec<u8>> {
    assert!(mtu > HEADER_LEN, "mtu must be larger than the chunk header");
    let payloads: Vec<&[u8]> = if data.is_empty() {
        vec![data]
    } else {
        data.chunks(mtu - HEADER_LEN).collect()
    };
    let total = u16::try_from(payloads.len()).expect("data too large for u16 chunk count");
    payloads
        .iter()
        .zip(0u16..)
        .map(|(payload, index)| [&index.to_be_bytes()[..], &total.to_be_bytes(), payload].concat())
        .collect()
}

/// 断片を溜めて、全部そろったら元のバイト列に戻す。1回の送受信につき1つ使う
#[derive(Default)]
pub struct Reassembler {
    parts: Vec<Option<Vec<u8>>>,
    received: usize,
}

impl Reassembler {
    pub fn new() -> Self {
        Self::default()
    }

    /// 全断片がそろった時点で Some(元のバイト列) を返す。順不同・重複は許容する
    pub fn push(&mut self, chunk: &[u8]) -> Result<Option<Vec<u8>>, ChunkError> {
        let (header, payload) = chunk
            .split_at_checked(HEADER_LEN)
            .ok_or(ChunkError::Malformed)?;
        let index = usize::from(u16::from_be_bytes([header[0], header[1]]));
        let total = usize::from(u16::from_be_bytes([header[2], header[3]]));
        if total == 0 || index >= total {
            return Err(ChunkError::Malformed);
        }
        if self.parts.is_empty() {
            self.parts = vec![None; total];
        } else if self.parts.len() != total {
            return Err(ChunkError::TotalMismatch);
        }
        if self.parts[index].is_none() {
            self.parts[index] = Some(payload.to_vec());
            self.received += 1;
        }
        if self.received < total {
            return Ok(None);
        }
        Ok(Some(
            self.parts.iter().flatten().flatten().copied().collect(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn data() -> Vec<u8> {
        (0..=255u8).cycle().take(1000).collect()
    }

    fn feed(r: &mut Reassembler, chunks: &[Vec<u8>]) -> Option<Vec<u8>> {
        chunks.iter().fold(None, |_, c| r.push(c).unwrap())
    }

    #[test]
    fn every_chunk_fits_mtu() {
        let chunks = split(&data(), 100);
        assert!(chunks.iter().all(|c| c.len() <= 100));
        assert!(chunks.len() > 1);
    }

    #[test]
    fn in_order_roundtrip() {
        let chunks = split(&data(), 100);
        assert_eq!(feed(&mut Reassembler::new(), &chunks), Some(data()));
    }

    #[test]
    fn out_of_order_and_duplicates_roundtrip() {
        let mut chunks = split(&data(), 100);
        chunks.reverse();
        chunks.push(chunks[0].clone());
        let mut r = Reassembler::new();
        let done: Vec<_> = chunks.iter().filter_map(|c| r.push(c).unwrap()).collect();
        assert_eq!(done.first(), Some(&data()));
    }

    #[test]
    fn incomplete_returns_none() {
        let chunks = split(&data(), 100);
        let mut r = Reassembler::new();
        assert_eq!(feed(&mut r, &chunks[..chunks.len() - 1]), None);
    }

    #[test]
    fn empty_data_roundtrip() {
        let chunks = split(&[], 100);
        assert_eq!(feed(&mut Reassembler::new(), &chunks), Some(vec![]));
    }

    #[test]
    fn malformed_chunk_is_rejected() {
        let mut r = Reassembler::new();
        assert_eq!(r.push(&[0, 0]), Err(ChunkError::Malformed));
        // index(5) >= total(2)
        assert_eq!(r.push(&[0, 5, 0, 2, 9]), Err(ChunkError::Malformed));
        // total = 0
        assert_eq!(r.push(&[0, 0, 0, 0]), Err(ChunkError::Malformed));
    }

    #[test]
    fn mismatched_total_is_rejected() {
        let mut r = Reassembler::new();
        r.push(&[0, 0, 0, 3, 1]).unwrap();
        assert_eq!(r.push(&[0, 1, 0, 4, 2]), Err(ChunkError::TotalMismatch));
    }
}
