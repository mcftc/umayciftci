import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { guests, isFamily, notes, removeNote } from "@/lib/archive";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hatıra defteri", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ key?: string }> };

/** The family's private page: /tr/yonet?key=… (Turkish only). */
export default async function Archive({ searchParams }: Props) {
  const { key } = await searchParams;
  if (!isFamily(key)) return <p className="card-paper mx-auto max-w-md p-8 text-center text-lg">Bu sayfa aileye özel. Açmak için size gönderilen bağlantıyı kullanın.</p>;

  const loaded = await Promise.all([notes(), guests()]).catch(() => null);
  if (!loaded) return <p className="card-paper mx-auto max-w-md p-8 text-center text-lg">Kayıtlara şu an ulaşılamadı. Biraz sonra yeniden deneyin.</p>;
  const [messages, people] = loaded;

  async function remove(form: FormData) {
    "use server";
    const url = String(form.get("url") ?? "");
    if (!isFamily(String(form.get("key") ?? ""))) return;
    // Only guest-book notes that really are in our own store.
    if ((await notes()).some((n) => n.url === url)) await removeNote(url);
    revalidatePath("/[locale]/yonet", "page");
  }

  const when = new Intl.DateTimeFormat("tr", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-5xl">Hatıra defteri</h1>
      <section>
        <h2 className="text-3xl">Notlar ({messages.length})</h2>
        <ul className="mt-3 space-y-3">
          {messages.map((n) => (
            <li key={n.url} className="card-paper p-5">
              <p className="text-lg leading-snug">{n.message}</p>
              <p className="mt-2 flex flex-wrap items-center gap-3 text-ink/80">
                <b>{n.name}</b> {when.format(n.at)}
              </p>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm underline underline-offset-4">Bu notu sil</summary>
                <form action={remove} className="mt-2">
                  <input type="hidden" name="key" value={key} />
                  <input type="hidden" name="url" value={n.url} />
                  <button className="min-h-11 rounded-full bg-red px-4 font-bold text-white">Evet, kalıcı olarak sil</button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="text-3xl">Doğum gününe gelenler ({people.length})</h2>
        <ul className="card-paper mt-3 grid gap-x-6 gap-y-1 p-5 sm:grid-cols-2">
          {people.map((g) => (
            <li key={g.url}>
              {g.firstName} {g.lastName}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
