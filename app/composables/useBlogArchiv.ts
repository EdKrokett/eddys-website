import type { BlogArchivEntry, BlogNachbarn } from '#shared/types/wordpress'

/**
 * Alle Beiträge nach Jahr, dazu die Skala über alle Jahre — für `/blog/archiv`.
 * Mit `nurWerbung` nur die unter „Werbung“ eingeordneten, für `/blog/archiv/werbung`.
 * Konzept: docs/blog-archiv.md.
 *
 * Gefiltert wird in `transform`, also vor der Payload: Die Werbung-Ansicht trägt 17
 * Einträge statt rund 250 ins HTML. Deshalb auch ein eigener Key, sonst bekäme die eine
 * Ansicht beim Wechsel im Browser die zwischengespeicherte Liste der anderen.
 */
export async function useBlogArchiv(options: { nurWerbung?: boolean } = {}) {
  const nurWerbung = options.nurWerbung === true
  const { data, status, error } = await useFetch<BlogArchivEntry[]>('/api/blog/archiv', {
    key: nurWerbung ? 'blog-archiv-werbung' : 'blog-archiv',
    transform: list => (nurWerbung ? list.filter(entry => entry.werbung) : list),
  })

  const entries = computed(() => data.value ?? [])
  const years = computed(() => groupArchivByYear(entries.value))
  const skala = computed(() => archivSkala(years.value))
  const total = computed(() => entries.value.length)

  return { entries, years, skala, total, status, error }
}

/**
 * Nachbarn und verwandte Beiträge für den Weiterlesen-Block. Scheitert die Anfrage,
 * bleibt `nachbarn` null und der Block entfällt — die Beitragsseite selbst hängt nicht
 * davon ab.
 */
export async function useBlogNachbarn(slug: string) {
  const { data, status } = await useFetch<BlogNachbarn>(
    `/api/blog/${encodeURIComponent(slug)}/nachbarn`,
    { key: `blog-nachbarn-${slug}` },
  )

  return { nachbarn: data, status }
}
