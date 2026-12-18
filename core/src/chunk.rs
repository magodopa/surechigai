pub const HEADER_LEN: usize = 4;
/// 1枚のカードを運ぶ断片数の上限
pub const MAX_CHUNKS: usize = 1024;
/// 断片を戻した後のバイト数の上限
pub const MAX_DATA_LEN: usize = 16 * 1024;

#[derive(Debug, PartialEq)]
pub enum ChunkError {
    Malformed,
    TotalMismatch,
    TooLarge,
}

/// 各断片(ヘッダ込み)が mtu バイト以内になるよう data を分割する。mtu はヘッダより大きいこと
pub fn split(data: &[u8], mtu: usize) -> Result<Vec<Vec<u8>>, ChunkError> {
    assert!(mtu > HEADER_LEN, "mtu must be larger than the chunk header");
    let payloads: Vec<&[u8]> = if data.is_empty() {
        vec![data]
    } else {
        data.chunks(mtu - HEADER_LEN).collect()
    };
    if payloads.len() > MAX_CHUNKS {
        return Err(ChunkError::TooLarge);
    }
    // MAX_CHUNKS が u16 に収まるので変換は失敗しない
    let total = payloads.len() as u16;
    Ok(payloads
        .iter()
        .zip(0u16..)
        .map(|(payload, index)| [&index.to_be_bytes()[..], &total.to_be_bytes(), payload].concat())
        .collect())
}

/// 断片を溜めて、全部そろったら元のバイト列に戻す。1回の送受信につき1つ使う
#[derive(Default)]
pub struct Reassembler {
    parts: Vec<Option<Vec<u8>>>,
    received: usize,
    bytes: usize,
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
        if total > MAX_CHUNKS {
            return Err(ChunkError::TooLarge);
        }
        if self.parts.is_empty() {
            self.parts = vec![None; total];
        } else if self.parts.len() != total {
            return Err(ChunkError::TotalMismatch);
        }
        if self.parts[index].is_none() {
            if self.bytes + payload.len() > MAX_DATA_LEN {
                return Err(ChunkError::TooLarge);
            }
            self.parts[index] = Some(payload.to_vec());
            self.received += 1;
            self.bytes += payload.len();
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
        let chunks = split(&data(), 100).unwrap();
        assert!(chunks.iter().all(|c| c.len() <= 100));
        assert!(chunks.len() > 1);
    }

    #[test]
    fn in_order_roundtrip() {
        let chunks = split(&data(), 100).unwrap();
        assert_eq!(feed(&mut Reassembler::new(), &chunks), Some(data()));
    }

    #[test]
    fn out_of_order_and_duplicates_roundtrip() {
        let mut chunks = split(&data(), 100).unwrap();
        chunks.reverse();
        chunks.push(chunks[0].clone());
        let mut r = Reassembler::new();
        let done: Vec<_> = chunks.iter().filter_map(|c| r.push(c).unwrap()).collect();
        assert_eq!(done.first(), Some(&data()));
    }

    #[test]
    fn incomplete_returns_none() {
        let chunks = split(&data(), 100).unwrap();
        let mut r = Reassembler::new();
        assert_eq!(feed(&mut r, &chunks[..chunks.len() - 1]), None);
    }

    #[test]
    fn empty_data_roundtrip() {
        let chunks = split(&[], 100).unwrap();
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
    fn chunk_count_limit_is_inclusive() {
        // mtu = ヘッダ + 1 で 1バイトずつ運ぶ
        assert_eq!(
            split(&vec![0; MAX_CHUNKS], HEADER_LEN + 1).unwrap().len(),
            MAX_CHUNKS
        );
        assert_eq!(
            split(&vec![0; MAX_CHUNKS + 1], HEADER_LEN + 1),
            Err(ChunkError::TooLarge)
        );
        let header = |total: u16| [0, 0, (total >> 8) as u8, total as u8, 1];
        let max = MAX_CHUNKS as u16;
        assert_eq!(Reassembler::new().push(&header(max)), Ok(None));
        assert_eq!(
            Reassembler::new().push(&header(max + 1)),
            Err(ChunkError::TooLarge)
        );
    }

    #[test]
    fn data_size_limit_is_inclusive() {
        let chunks = |len| split(&vec![7; len], 1000).unwrap();
        assert_eq!(
            feed(&mut Reassembler::new(), &chunks(MAX_DATA_LEN)),
            Some(vec![7; MAX_DATA_LEN])
        );
        let mut r = Reassembler::new();
        let over = chunks(MAX_DATA_LEN + 1);
        let results: Vec<_> = over.iter().map(|c| r.push(c)).collect();
        assert_eq!(results.last(), Some(&Err(ChunkError::TooLarge)));
    }

    #[test]
    fn duplicate_chunks_do_not_count_toward_size() {
        let chunks = split(&vec![7; MAX_DATA_LEN], 1000).unwrap();
        let mut r = Reassembler::new();
        for _ in 0..3 {
            r.push(&chunks[0]).unwrap();
        }
        assert_eq!(feed(&mut r, &chunks), Some(vec![7; MAX_DATA_LEN]));
    }

    #[test]
    fn mismatched_total_is_rejected() {
        let mut r = Reassembler::new();
        r.push(&[0, 0, 0, 3, 1]).unwrap();
        assert_eq!(r.push(&[0, 1, 0, 4, 2]), Err(ChunkError::TotalMismatch));
    }
}
