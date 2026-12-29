import type { Line } from './lines'

export interface Station {
  name: string
  /** Without the LRT. CG is the Changi Airport branch, which has the East-West Line's colour. */
  codes: string[]
}

/** The line of a station code, such as NS for NS17. */
export const lineOf = (code: string) => (code.startsWith('CG') ? 'EW' : code.slice(0, 2)) as Line
export const linesOf = (s: Station) => s.codes.map(lineOf)

const list = (text: string): Station[] =>
  text.trim().split('\n').map((row) => {
    const [name, codes] = row.trim().split(': ')
    return { name, codes: codes.split(' ') }
  })

/**
 * All 149 MRT stations open at the end of December 2026, from the ones most
 * people can place to the ones few can. It is about knowing all the colours, so
 * a busy interchange with a line that people forget is further down. A game goes
 * through the groups in this order, but players never see them, because what is
 * hard depends on where you live.
 */
export const GROUPS: Station[][] = [
  list(`
    Ang Mo Kio: NS16
    Toa Payoh: NS19
    Yishun: NS13
    Somerset: NS23
    Novena: NS20
    Sembawang: NS11
    Choa Chu Kang: NS4
    Bedok: EW5
    Pasir Ris: EW1
    Clementi: EW23
    Tanjong Pagar: EW15
    Changi Airport: CG2
    Boon Lay: EW27
    Tiong Bahru: EW17
    Queenstown: EW19
    Punggol: NE17
    Sengkang: NE16
    Hougang: NE14
    Clarke Quay: NE5
    Holland Village: CC21
    Esplanade: CC3
    Stadium: CC6
    Kent Ridge: CC24
    Bukit Panjang: DT1
    Beauty World: DT5
    Downtown: DT17
    Fort Canning: DT20
    Gardens by the Bay: TE22
    Marine Parade: TE26
    Maxwell: TE18
    Great World: TE15
    Jurong East: NS1 EW24
    City Hall: NS25 EW13
    Raffles Place: NS26 EW14
    Bishan: NS17 CC15
    Dhoby Ghaut: NS24 NE6 CC1
    Paya Lebar: EW8 CC9
    Serangoon: NE12 CC13
    HarbourFront: NE1 CC29
  `),
  list(`
    Bukit Batok: NS2
    Khatib: NS14
    Admiralty: NS10
    Kranji: NS7
    Braddell: NS18
    Yio Chu Kang: NS15
    Marina South Pier: NS28
    Simei: EW3
    Tanah Merah: EW4
    Eunos: EW7
    Aljunied: EW9
    Kallang: EW10
    Lavender: EW11
    Redhill: EW18
    Commonwealth: EW20
    Lakeside: EW26
    Joo Koon: EW29
    Tuas Crescent: EW31
    Tuas West Road: EW32
    Tuas Link: EW33
    Farrer Park: NE8
    Boon Keng: NE9
    Potong Pasir: NE10
    Kovan: NE13
    Punggol Coast: NE18
    Bras Basah: CC2
    Nicoll Highway: CC5
    one-north: CC23
    Pasir Panjang: CC26
    Haw Par Villa: CC25
    Farrer Road: CC20
    Tai Seng: CC11
    Lorong Chuan: CC14
    Marymount: CC16
    King Albert Park: DT6
    Sixth Avenue: DT7
    Hillview: DT3
    Rochor: DT13
    Telok Ayer: DT18
    Jalan Besar: DT22
    Bencoolen: DT21
    Bedok Reservoir: DT30
    Tampines East: DT33
    Tampines West: DT31
    Upper Thomson: TE8
    Orchard Boulevard: TE13
    Shenton Way: TE19
    Katong Park: TE24
    Tanjong Katong: TE25
    Siglap: TE28
    Woodlands North: TE1
    Napier: TE12
    Orchard: NS22 TE14
    Woodlands: NS9 TE2
    Marina Bay: NS27 CC33 TE20
    Outram Park: EW16 NE3 TE17
    Bugis: EW12 DT14
    Tampines: EW2 DT32
    Chinatown: NE4 DT19
    Little India: NE7 DT12
    Buona Vista: EW21 CC22
    Botanic Gardens: CC19 DT9
    Promenade: CC4 DT15
    Bayfront: CC34 DT16
  `),
  list(`
    Bukit Gombak: NS3
    Yew Tee: NS5
    Marsiling: NS8
    Canberra: NS12
    Kembangan: EW6
    Dover: EW22
    Chinese Garden: EW25
    Pioneer: EW28
    Gul Circle: EW30
    Woodleigh: NE11
    Buangkok: NE15
    Mountbatten: CC7
    Dakota: CC8
    Bartley: CC12
    Labrador Park: CC27
    Telok Blangah: CC28
    Keppel: CC30
    Cantonment: CC31
    Prince Edward Road: CC32
    Cashew: DT2
    Hume: DT4
    Tan Kah Kee: DT8
    Bendemeer: DT23
    Geylang Bahru: DT24
    Mattar: DT25
    Ubi: DT27
    Kaki Bukit: DT28
    Bedok North: DT29
    Upper Changi: DT34
    Xilin: DT36
    Woodlands South: TE3
    Springleaf: TE4
    Lentor: TE5
    Mayflower: TE6
    Bright Hill: TE7
    Havelock: TE16
    Tanjong Rhu: TE23
    Marine Terrace: TE27
    Bayshore: TE29
    Bedok South: TE30
    Newton: NS21 DT11
    Expo: CG1 DT35
    MacPherson: CC10 DT26
    Caldecott: CC17 TE9
    Stevens: DT10 TE11
    Sungei Bedok: DT37 TE31
  `),
]

export const STATIONS = GROUPS.flat()
