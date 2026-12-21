// Towns with their own "Events in <town>" page (good for Google searches like
// "events in Kisumu this weekend"). match = words to look for in the location.
export const CITIES = [
  { slug: "nairobi", name: "Nairobi", match: ["nairobi", "westlands", "kilimani", "karen", "parklands", "cbd", "kasarani", "ngong road", "upper hill", "lavington", "runda", "gigiri", "embakasi", "rongai", "ruaka"] },
  { slug: "mombasa", name: "Mombasa", match: ["mombasa", "nyali", "bamburi", "shanzu", "likoni", "mtwapa"] },
  { slug: "kisumu", name: "Kisumu", match: ["kisumu"] },
  { slug: "nakuru", name: "Nakuru", match: ["nakuru"] },
  { slug: "eldoret", name: "Eldoret", match: ["eldoret", "iten"] },
  { slug: "machakos", name: "Machakos", match: ["machakos", "athi river", "mlolongo", "syokimau"] },
  { slug: "thika", name: "Thika", match: ["thika", "juja"] },
  { slug: "nyeri", name: "Nyeri", match: ["nyeri"] },
  { slug: "meru", name: "Meru", match: ["meru"] },
  { slug: "kakamega", name: "Kakamega", match: ["kakamega"] },
  { slug: "kisii", name: "Kisii", match: ["kisii"] },
  { slug: "naivasha", name: "Naivasha", match: ["naivasha"] },
  { slug: "nanyuki", name: "Nanyuki", match: ["nanyuki"] },
  { slug: "diani", name: "Diani", match: ["diani", "ukunda", "kwale"] },
  { slug: "malindi", name: "Malindi", match: ["malindi", "watamu", "kilifi"] },
  { slug: "kitale", name: "Kitale", match: ["kitale", "kachibora"] },
  { slug: "ruiru", name: "Ruiru", match: ["ruiru", "kahawa", "membley", "tatu city"] },
  { slug: "kitengela", name: "Kitengela", match: ["kitengela", "isinya"] },
  { slug: "rongai", name: "Rongai", match: ["rongai", "ongata rongai"] },
  { slug: "kiambu", name: "Kiambu", match: ["kiambu", "limuru", "kikuyu", "ruaka", "kereita"] },
  { slug: "kericho", name: "Kericho", match: ["kericho"] },
  { slug: "embu", name: "Embu", match: ["embu"] },
  { slug: "homa-bay", name: "Homa Bay", match: ["homa bay", "homabay", "rusinga", "mbita", "sindo"] },
  { slug: "bungoma", name: "Bungoma", match: ["bungoma", "webuye", "kimilili"] },
  { slug: "kabarnet", name: "Kabarnet", match: ["kabarnet", "baringo", "eldama ravine"] },
] as const;

export type City = (typeof CITIES)[number];

export function findCity(slug: string): City | undefined {
  return CITIES.find((c) => c.slug === slug.toLowerCase());
}

export function inCity(location: string | null | undefined, city: City): boolean {
  const loc = (location || "").toLowerCase();
  return city.match.some((m) => loc.includes(m));
}

/** Does a place (town + area) belong to this city? */
export function placeInCity(town: string | null | undefined, area: string | null | undefined, city: City): boolean {
  return inCity(`${town || ""} ${area || ""}`, city);
}
