import Image from 'next/image'
import Link from 'next/link'

export function BrandLogo({ large = false }: { large?: boolean }) {
  return (
    <Link href="/" aria-label="Groomly home" className="inline-flex min-w-0 items-center gap-2.5">
      <Image
        src="/groomly-official.webp"
        alt=""
        width={40}
        height={41}
        sizes="40px"
        className="h-auto w-10 shrink-0 object-contain"
      />
      <span className={`whitespace-nowrap font-semibold tracking-tight ${large ? 'text-lg' : ''}`}>
        groomly<span className="text-[#789a84]">.</span>
      </span>
    </Link>
  )
}
