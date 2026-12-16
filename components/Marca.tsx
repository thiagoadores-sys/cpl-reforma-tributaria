import Image from 'next/image'
import Link from 'next/link'

/** Logo CPL: símbolo oficial + nome. */
export function Marca({ compacta = false, href = '/' }: { compacta?: boolean; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="CPL Soluções Empresariais — página inicial">
      <Image src="/brand/cpl-simbolo.png" alt="" width={36} height={36} className="rounded-lg" priority />
      <span className="leading-none">
        <span className="block text-lg font-extrabold tracking-tight text-white">CPL</span>
        {!compacta && (
          <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-suave">Soluções Empresariais</span>
        )}
      </span>
    </Link>
  )
}
