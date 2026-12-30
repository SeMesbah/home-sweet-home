# Where the recorded notes come from

The files in `src/audio/sounds/` are made from single notes of two free libraries. Both are under CC0 1.0 Universal (public domain): https://creativecommons.org/publicdomain/zero/1.0/. Naming them is not required, it is fair.

| Library                                     | Address                               | Commit                                     |
| ------------------------------------------- | ------------------------------------- | ------------------------------------------ |
| VSCO 2 Community Edition, Versilian Studios | https://github.com/sgossner/VSCO-2-CE | `52ceb8232052f43e60090dbdccc6eff7d0252ac2` |
| Versilian Community Sample Library (VCSL)   | https://github.com/sgossner/VCSL      | `7f9e4b50cf48d03092cbcb8091c77bc67cd81409` |

## Original files

**`grand.bin`**, from VSCO 2 CE, folder `Keys/Upright Nr1`:
`UR1_G2_mf_RR1.wav`, `UR1_C3_mf_RR1.wav`, `UR1_G3_mf_RR1.wav`, `UR1_C4_mf_RR1.wav`, `UR1_G4_mf_RR1.wav`, `UR1_C5_mf_RR1.wav`, `UR1_G5_mf_RR1.wav`, `UR1_C6_mf_RR1.wav`, `UR1_G6_mf_RR1.wav`, `UR1_C4_pp_RR1.wav`, `UR1_G4_pp_RR1.wav`, `UR1_C5_pp_RR1.wav`, `UR1_G5_pp_RR1.wav`, `UR1_C6_pp_RR1.wav`

**`contrabass.bin`**, from VSCO 2 CE, folder `Strings/Solo Contrabass/Pizz`:
`BKCtbss_Pizz_D1_v1_rr1.wav`, `BKCtbss_Pizz_F#1_v1_rr1.wav`, `BKCtbss_Pizz_A1_v1_rr1.wav`, `BKCtbss_Pizz_C#2_v1_rr1.wav`, `BKCtbss_Pizz_E2_v1_rr1.wav`, `BKCtbss_Pizz_B2_v1_rr1.wav`

**`cellos.bin`**, from VSCO 2 CE, folder `Strings/Cello Section/susvib`:
`susvib_C1_v1_1.wav`, `susvib_G1_v1_1.wav`, `susvib_B1_v1_1.wav`, `susvib_F2_v1_1.wav`, `susvib_C3_v1_1.wav`, `susvib_E3_v1_1.wav`

**`flute.bin`**, from VSCO 2 CE, folder `Woodwinds/Flute/susvib`:
`LDFlute_susvib_C3_v1_1.wav`, `LDFlute_susvib_E3_v1_1.wav`, `LDFlute_susvib_A3_v1_1.wav`, `LDFlute_susvib_E4_v1_1.wav`, `LDFlute_susvib_A4_v1_1.wav`, `LDFlute_susvib_E5_v1_1.wav`

**`harp.bin`**, from VCSL, folder `Chordophones/Composite Chordophones/Folk Harp`:
`EWHarp_Normal_E1_v2_RR1.wav`, `EWHarp_Normal_A#1_v2_RR1.wav`, `EWHarp_Normal_E2_v2_RR1.wav`, `EWHarp_Normal_A#2_v2_RR1.wav`, `EWHarp_Normal_E3_v2_RR1.wav`, `EWHarp_Normal_A#3_v2_RR1.wav`, `EWHarp_Normal_E4_v2_RR1.wav`, `EWHarp_Normal_A#4_v2_RR1.wav`, `EWHarp_Normal_E5_v2_RR1.wav`

## What was changed

By `scripts/samples/pack.mjs`, for every note: one of the two microphones, no rumble below the tone, no silence before it, cut and faded, 32 kHz, equally loud, compressed to IMA ADPCM. Only the pitch, the length and the sound are kept, no other text of the original files.

- Piano: hard starts eased, moved by a few cents to the pitch of its key, soft and firm recordings blended and dulled into three touches.
- Harp and bass: hard starts eased. The harp is dulled.
- Cellos and flute: the slow swelling within a held note is evened out.
