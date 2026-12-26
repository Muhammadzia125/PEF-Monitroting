import type { DistrictEntry } from '../types/mne';

export const PROVINCES = [
  'Punjab',
  'Islamabad Capital Territory',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Azad Jammu & Kashmir',
  'Gilgit-Baltistan',
] as const;

export const SEED_DISTRICTS: DistrictEntry[] = [
  // ================= PUNJAB (All 41 Districts & Tehsils) =================
  {
    id: 'dst-pb-attock',
    province: 'Punjab',
    name: 'Attock',
    tehsils: ['Attock', 'Fateh Jang', 'Hasan Abdal', 'Hazro', 'Jand', 'Pindi Gheb'],
  },
  {
    id: 'dst-pb-bahawalnagar',
    province: 'Punjab',
    name: 'Bahawalnagar',
    tehsils: ['Bahawalnagar', 'Chishtian', 'Fort Abbas', 'Haroonabad', 'Minchinabad'],
  },
  {
    id: 'dst-pb-bahawalpur',
    province: 'Punjab',
    name: 'Bahawalpur',
    tehsils: ['Ahmadpur East', 'Bahawalpur City', 'Bahawalpur Saddar', 'Hasilpur', 'Khairpur Tamewali', 'Yazman'],
  },
  {
    id: 'dst-pb-bhakkar',
    province: 'Punjab',
    name: 'Bhakkar',
    tehsils: ['Bhakkar', 'Darya Khan', 'Kallurkot', 'Mankera'],
  },
  {
    id: 'dst-pb-chakwal',
    province: 'Punjab',
    name: 'Chakwal',
    tehsils: ['Chakwal', 'Choa Saidan Shah', 'Kallar Kahar'],
  },
  {
    id: 'dst-pb-chiniot',
    province: 'Punjab',
    name: 'Chiniot',
    tehsils: ['Bhowana', 'Chiniot', 'Lalian'],
  },
  {
    id: 'dst-pb-dgkhan',
    province: 'Punjab',
    name: 'Dera Ghazi Khan',
    tehsils: ['Dera Ghazi Khan', 'Kot Chutta', 'De-Excluded Area DG Khan'],
  },
  {
    id: 'dst-pb-faisalabad',
    province: 'Punjab',
    name: 'Faisalabad',
    tehsils: ['Chak Jhumra', 'Faisalabad City', 'Faisalabad Saddar', 'Jaranwala', 'Sammundri', 'Tandlianwala'],
  },
  {
    id: 'dst-pb-gujranwala',
    province: 'Punjab',
    name: 'Gujranwala',
    tehsils: ['Gujranwala City', 'Gujranwala Saddar', 'Kamoki', 'Nowshera Virkan'],
  },
  {
    id: 'dst-pb-gujrat',
    province: 'Punjab',
    name: 'Gujrat',
    tehsils: ['Gujrat', 'Jalalpur Jattan', 'Kharian', 'Kunjah', 'Sarai Alamgir'],
  },
  {
    id: 'dst-pb-hafizabad',
    province: 'Punjab',
    name: 'Hafizabad',
    tehsils: ['Hafizabad', 'Pindi Bhattian'],
  },
  {
    id: 'dst-pb-jhang',
    province: 'Punjab',
    name: 'Jhang',
    tehsils: ['Ahmadpur Sial', 'Athara Hazari', 'Jhang', 'Mandi Shah Jewana', 'Shorkot'],
  },
  {
    id: 'dst-pb-jhelum',
    province: 'Punjab',
    name: 'Jhelum',
    tehsils: ['Dina', 'Jhelum', 'Pind Dadan Khan', 'Sohawa'],
  },
  {
    id: 'dst-pb-kasur',
    province: 'Punjab',
    name: 'Kasur',
    tehsils: ['Chunian', 'Kasur', 'Kot Radha Kishan', 'Pattoki'],
  },
  {
    id: 'dst-pb-khanewal',
    province: 'Punjab',
    name: 'Khanewal',
    tehsils: ['Jahanian', 'Kabirwala', 'Khanewal', 'Mian Channu'],
  },
  {
    id: 'dst-pb-khushab',
    province: 'Punjab',
    name: 'Khushab',
    tehsils: ['Khushab', 'Naushera', 'Noorpur Thal', 'Quaidabad'],
  },
  {
    id: 'dst-pb-kotaddu',
    province: 'Punjab',
    name: 'Kot Addu',
    tehsils: ['Chowk Sarwar Shaheed', 'Kot Addu'],
  },
  {
    id: 'dst-pb-lahore',
    province: 'Punjab',
    name: 'Lahore',
    tehsils: ['Allama Iqbal Town', 'Lahore Cantt', 'Lahore City', 'Model Town', 'Raiwind', 'Shalimar', 'Wagah'],
  },
  {
    id: 'dst-pb-layyah',
    province: 'Punjab',
    name: 'Layyah',
    tehsils: ['Chaubara', 'Karor Lal Esan', 'Layyah'],
  },
  {
    id: 'dst-pb-lodhran',
    province: 'Punjab',
    name: 'Lodhran',
    tehsils: ['Dunyapur', 'Kahror Pacca', 'Lodhran'],
  },
  {
    id: 'dst-pb-mandibahauddin',
    province: 'Punjab',
    name: 'Mandi Bahauddin',
    tehsils: ['Malakwal', 'Mandi Bahauddin', 'Phalia'],
  },
  {
    id: 'dst-pb-mianwali',
    province: 'Punjab',
    name: 'Mianwali',
    tehsils: ['Isakhel', 'Mianwali', 'Piplan'],
  },
  {
    id: 'dst-pb-multan',
    province: 'Punjab',
    name: 'Multan',
    tehsils: ['Jalalpur Pirwala', 'Multan City', 'Multan Saddar', 'Shujabad'],
  },
  {
    id: 'dst-pb-murree',
    province: 'Punjab',
    name: 'Murree',
    tehsils: ['Kotli Sattian', 'Murree'],
  },
  {
    id: 'dst-pb-muzaffargarh',
    province: 'Punjab',
    name: 'Muzaffargarh',
    tehsils: ['Alipur', 'Jatoi', 'Muzaffargarh'],
  },
  {
    id: 'dst-pb-nankana',
    province: 'Punjab',
    name: 'Nankana Sahib',
    tehsils: ['Nankana Sahib', 'Sangla Hill', 'Shahkot'],
  },
  {
    id: 'dst-pb-narowal',
    province: 'Punjab',
    name: 'Narowal',
    tehsils: ['Narowal', 'Shakargarh', 'Zafarwal'],
  },
  {
    id: 'dst-pb-okara',
    province: 'Punjab',
    name: 'Okara',
    tehsils: ['Depalpur', 'Okara', 'Renala Khurd'],
  },
  {
    id: 'dst-pb-pakpattan',
    province: 'Punjab',
    name: 'Pakpattan',
    tehsils: ['Arifwala', 'Pakpattan'],
  },
  {
    id: 'dst-pb-ryk',
    province: 'Punjab',
    name: 'Rahim Yar Khan',
    tehsils: ['Khanpur', 'Liaqatpur', 'Rahim Yar Khan', 'Sadiqabad'],
  },
  {
    id: 'dst-pb-rajanpur',
    province: 'Punjab',
    name: 'Rajanpur',
    tehsils: ['Jampur', 'Rajanpur', 'Rojhan'],
  },
  {
    id: 'dst-pb-rawalpindi',
    province: 'Punjab',
    name: 'Rawalpindi',
    tehsils: ['Gujar Khan', 'Kahuta', 'Kallar Syedan', 'Rawalpindi', 'Taxila'],
  },
  {
    id: 'dst-pb-sahiwal',
    province: 'Punjab',
    name: 'Sahiwal',
    tehsils: ['Chichawatni', 'Sahiwal'],
  },
  {
    id: 'dst-pb-sargodha',
    province: 'Punjab',
    name: 'Sargodha',
    tehsils: ['Bhalwal', 'Bhera', 'Kot Momin', 'Sahiwal (Sargodha)', 'Sargodha', 'Shahpur', 'Sillanwali'],
  },
  {
    id: 'dst-pb-sheikhupura',
    province: 'Punjab',
    name: 'Sheikhupura',
    tehsils: ['Ferozewala', 'Muridke', 'Safdarabad', 'Sharakpur', 'Sheikhupura'],
  },
  {
    id: 'dst-pb-sialkot',
    province: 'Punjab',
    name: 'Sialkot',
    tehsils: ['Daska', 'Pasrur', 'Sambrial', 'Sialkot'],
  },
  {
    id: 'dst-pb-talagang',
    province: 'Punjab',
    name: 'Talagang',
    tehsils: ['Lawa', 'Talagang'],
  },
  {
    id: 'dst-pb-taunsa',
    province: 'Punjab',
    name: 'Taunsa',
    tehsils: ['Koh-e-Suleman', 'Taunsa', 'Vehowa'],
  },
  {
    id: 'dst-pb-tts',
    province: 'Punjab',
    name: 'Toba Tek Singh',
    tehsils: ['Gojra', 'Kamalia', 'Pirmahal', 'Toba Tek Singh'],
  },
  {
    id: 'dst-pb-vehari',
    province: 'Punjab',
    name: 'Vehari',
    tehsils: ['Burewala', 'Mailsi', 'Vehari'],
  },
  {
    id: 'dst-pb-wazirabad',
    province: 'Punjab',
    name: 'Wazirabad',
    tehsils: ['Ali Pur Chattha', 'Wazirabad'],
  },

  // ================= ISLAMABAD CAPITAL TERRITORY =================
  {
    id: 'dst-ict-islamabad',
    province: 'Islamabad Capital Territory',
    name: 'Islamabad',
    tehsils: ['Islamabad City', 'Bhara Kahu', 'Sihala', 'Tarnol', 'Nilore'],
  },

  // ================= SINDH (All Major Divisions / Districts) =================
  {
    id: 'dst-sd-karachi',
    province: 'Sindh',
    name: 'Karachi',
    tehsils: ['Karachi Central', 'Karachi East', 'Karachi South', 'Karachi West', 'Korangi', 'Malir', 'Keamari'],
  },
  {
    id: 'dst-sd-hyderabad',
    province: 'Sindh',
    name: 'Hyderabad',
    tehsils: ['Hyderabad City', 'Hyderabad Rural', 'Latifabad', 'Qasimabad'],
  },
  {
    id: 'dst-sd-sukkur',
    province: 'Sindh',
    name: 'Sukkur',
    tehsils: ['New Sukkur', 'Pano Aqil', 'Rohri', 'Salehpat', 'Sukkur City'],
  },
  {
    id: 'dst-sd-larkana',
    province: 'Sindh',
    name: 'Larkana',
    tehsils: ['Bakrani', 'Dokri', 'Larkana', 'Ratodero'],
  },
  {
    id: 'dst-sd-mirpurkhas',
    province: 'Sindh',
    name: 'Mirpurkhas',
    tehsils: ['Digri', 'Hussain Bux Mari', 'Jhudo', 'Kot Ghulam Muhammad', 'Mirpurkhas', 'Sindhri'],
  },
  {
    id: 'dst-sd-sba',
    province: 'Sindh',
    name: 'Shaheed Benazirabad',
    tehsils: ['Daur', 'Kazi Ahmed', 'Nawabshah', 'Sakrand'],
  },
  {
    id: 'dst-sd-ghotki',
    province: 'Sindh',
    name: 'Ghotki',
    tehsils: ['Daharki', 'Ghotki', 'Khangarh', 'Mirpur Mathelo', 'Ubauro'],
  },
  {
    id: 'dst-sd-khairpur',
    province: 'Sindh',
    name: 'Khairpur',
    tehsils: ['Faiz Ganj', 'Gambat', 'Khairpur', 'Kingri', 'Kot Diji', 'Nara', 'Sobho Dero', 'Thari Mirwah'],
  },
  {
    id: 'dst-sd-jamshoro',
    province: 'Sindh',
    name: 'Jamshoro',
    tehsils: ['Kotri', 'Manjhand', 'Sehwan', 'Thano Bula Khan'],
  },
  {
    id: 'dst-sd-thatta',
    province: 'Sindh',
    name: 'Thatta',
    tehsils: ['Ghorabari', 'Keti Bunder', 'Mirpur Sakro', 'Thatta'],
  },
  {
    id: 'dst-sd-badin',
    province: 'Sindh',
    name: 'Badin',
    tehsils: ['Badin', 'Golarchi', 'Matli', 'Talhar', 'Tando Bago'],
  },
  {
    id: 'dst-sd-tharparkar',
    province: 'Sindh',
    name: 'Tharparkar',
    tehsils: ['Chachro', 'Dahli', 'Diplo', 'Islamkot', 'Mithi', 'Nagarparkar'],
  },
  {
    id: 'dst-sd-dadu',
    province: 'Sindh',
    name: 'Dadu',
    tehsils: ['Dadu', 'Johi', 'Khairpur Nathan Shah', 'Mehar'],
  },
  {
    id: 'dst-sd-sanghar',
    province: 'Sindh',
    name: 'Sanghar',
    tehsils: ['Jam Nawaz Ali', 'Khipro', 'Sanghar', 'Shahdadpur', 'Sinjhoro', 'Tando Adam'],
  },

  // ================= KHYBER PAKHTUNKHWA =================
  {
    id: 'dst-kp-peshawar',
    province: 'Khyber Pakhtunkhwa',
    name: 'Peshawar',
    tehsils: ['Peshawar City', 'Badbher', 'Chamkani', 'Hassan Khel', 'Mathra', 'Peshtakhara', 'Shah Alam'],
  },
  {
    id: 'dst-kp-mardan',
    province: 'Khyber Pakhtunkhwa',
    name: 'Mardan',
    tehsils: ['Garhi Kapura', 'Katlang', 'Mardan', 'Rustam', 'Takht Bhai'],
  },
  {
    id: 'dst-kp-abbottabad',
    province: 'Khyber Pakhtunkhwa',
    name: 'Abbottabad',
    tehsils: ['Abbottabad', 'Havelian', 'Lora', 'Lower Tanawal'],
  },
  {
    id: 'dst-kp-swat',
    province: 'Khyber Pakhtunkhwa',
    name: 'Swat',
    tehsils: ['Babuzai (Mingora)', 'Barikot', 'Behrain', 'Charbagh', 'Kabal', 'Khwazakhela', 'Matta'],
  },
  {
    id: 'dst-kp-nowshera',
    province: 'Khyber Pakhtunkhwa',
    name: 'Nowshera',
    tehsils: ['Jehangira', 'Nowshera', 'Pabbi'],
  },
  {
    id: 'dst-kp-charsadda',
    province: 'Khyber Pakhtunkhwa',
    name: 'Charsadda',
    tehsils: ['Charsadda', 'Shabqadar', 'Tangi'],
  },
  {
    id: 'dst-kp-kohat',
    province: 'Khyber Pakhtunkhwa',
    name: 'Kohat',
    tehsils: ['Dara Adam Khel', 'Gumbat', 'Kohat', 'Lachi'],
  },
  {
    id: 'dst-kp-mansehra',
    province: 'Khyber Pakhtunkhwa',
    name: 'Mansehra',
    tehsils: ['Bala Kot', 'Baffa Pakhal', 'Darband', 'Mansehra', 'Oghi'],
  },
  {
    id: 'dst-kp-dikhan',
    province: 'Khyber Pakhtunkhwa',
    name: 'Dera Ismail Khan',
    tehsils: ['Daraban', 'Dera Ismail Khan', 'Kulachi', 'Paharpur', 'Paroa'],
  },
  {
    id: 'dst-kp-bannu',
    province: 'Khyber Pakhtunkhwa',
    name: 'Bannu',
    tehsils: ['Baka Khel', 'Bannu', 'Domel', 'Kakki', 'Miryan', 'Wazir'],
  },
  {
    id: 'dst-kp-haripur',
    province: 'Khyber Pakhtunkhwa',
    name: 'Haripur',
    tehsils: ['Ghazi', 'Haripur', 'Khanpur'],
  },
  {
    id: 'dst-kp-swabi',
    province: 'Khyber Pakhtunkhwa',
    name: 'Swabi',
    tehsils: ['Lahor', 'Razar', 'Swabi', 'Topi'],
  },

  // ================= BALOCHISTAN =================
  {
    id: 'dst-ba-quetta',
    province: 'Balochistan',
    name: 'Quetta',
    tehsils: ['Chiltan', 'Panjpai', 'Quetta City', 'Quetta Saddar', 'Zarghoon'],
  },
  {
    id: 'dst-ba-gwadar',
    province: 'Balochistan',
    name: 'Gwadar',
    tehsils: ['Gwadar', 'Jiwani', 'Ormara', 'Pasni', 'Suntsar'],
  },
  {
    id: 'dst-ba-turbat',
    province: 'Balochistan',
    name: 'Kech (Turbat)',
    tehsils: ['Buleda', 'Dasht', 'Hoshab', 'Mand', 'Tump', 'Turbat'],
  },
  {
    id: 'dst-ba-khuzdar',
    province: 'Balochistan',
    name: 'Khuzdar',
    tehsils: ['Khuzdar', 'Naal', 'Ornach', 'Wadh', 'Zehri'],
  },
  {
    id: 'dst-ba-sibi',
    province: 'Balochistan',
    name: 'Sibi',
    tehsils: ['Kutmandai', 'Lehri', 'Sangan', 'Sibi'],
  },
  {
    id: 'dst-ba-zhob',
    province: 'Balochistan',
    name: 'Zhob',
    tehsils: ['Ashwat', 'Kakar Khurasan', 'Qamar Din Karez', 'Sambaza', 'Zhob'],
  },
  {
    id: 'dst-ba-loralai',
    province: 'Balochistan',
    name: 'Loralai',
    tehsils: ['Bori (Loralai)', 'Mekhtar'],
  },
  {
    id: 'dst-ba-nasirabad',
    province: 'Balochistan',
    name: 'Nasirabad',
    tehsils: ['Baba Kot', 'Chhatter', 'Dera Murad Jamali', 'Tambo'],
  },
  {
    id: 'dst-ba-lasbela',
    province: 'Balochistan',
    name: 'Lasbela',
    tehsils: ['Bela', 'Lakhra', 'Liari', 'Sonmiani (Winder)', 'Uthal'],
  },

  // ================= AZAD JAMMU & KASHMIR =================
  {
    id: 'dst-ajk-muzaffarabad',
    province: 'Azad Jammu & Kashmir',
    name: 'Muzaffarabad',
    tehsils: ['Muzaffarabad', 'Naseerabad'],
  },
  {
    id: 'dst-ajk-mirpur',
    province: 'Azad Jammu & Kashmir',
    name: 'Mirpur',
    tehsils: ['Dadyal', 'Mirpur'],
  },
  {
    id: 'dst-ajk-kotli',
    province: 'Azad Jammu & Kashmir',
    name: 'Kotli',
    tehsils: ['Charhoi', 'Fatehpur Thakiala', 'Khui Ratta', 'Kotli', 'Sehnsa'],
  },
  {
    id: 'dst-ajk-poonch',
    province: 'Azad Jammu & Kashmir',
    name: 'Poonch (Rawalakot)',
    tehsils: ['Abbaspur', 'Hajira', 'Rawalakot', 'Thorar'],
  },
  {
    id: 'dst-ajk-bagh',
    province: 'Azad Jammu & Kashmir',
    name: 'Bagh',
    tehsils: ['Bagh', 'Dhirkot', 'Hari Ghel'],
  },

  // ================= GILGIT-BALTISTAN =================
  {
    id: 'dst-gb-gilgit',
    province: 'Gilgit-Baltistan',
    name: 'Gilgit',
    tehsils: ['Danyor', 'Gilgit', 'Juglot'],
  },
  {
    id: 'dst-gb-skardu',
    province: 'Gilgit-Baltistan',
    name: 'Skardu',
    tehsils: ['Gultari', 'Roundu', 'Skardu'],
  },
  {
    id: 'dst-gb-hunza',
    province: 'Gilgit-Baltistan',
    name: 'Hunza',
    tehsils: ['Aliabad', 'Gojal'],
  },
  {
    id: 'dst-gb-diamer',
    province: 'Gilgit-Baltistan',
    name: 'Diamer',
    tehsils: ['Chilas', 'Darel', 'Tangir'],
  },
  {
    id: 'dst-gb-ghizer',
    province: 'Gilgit-Baltistan',
    name: 'Ghizer',
    tehsils: ['Gahkuch', 'Gupis', 'Ishkoman', 'Punial'],
  },
];

export function getProvincesFromDistricts(districts: DistrictEntry[]): string[] {
  const set = new Set<string>(PROVINCES);
  for (const d of districts) {
    if (d.province) set.add(d.province);
  }
  return Array.from(set);
}

export function getDistrictsForProvince(
  districts: DistrictEntry[],
  province: string
): DistrictEntry[] {
  if (!province || province === 'All') return districts;
  return districts.filter((d) => (d.province || 'Punjab') === province);
}

export function getTehsilsForDistrict(
  districts: DistrictEntry[],
  districtName: string,
  province?: string
): string[] {
  const match = districts.find(
    (d) =>
      d.name === districtName &&
      (!province || province === 'All' || (d.province || 'Punjab') === province)
  );
  return match ? match.tehsils : [];
}
