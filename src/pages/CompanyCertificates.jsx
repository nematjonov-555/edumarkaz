import { PageHeader } from '../components/ui.jsx'
import CertificateGenerator from '../components/CertificateGenerator.jsx'

export default function CompanyCertificates() {
  return (
    <div>
      <PageHeader
        eyebrow="Boshqaruv"
        title="Sertifikatlar"
        description="Shablon yuklang, o‘quvchi ismi va bitirgan yo‘nalishini kiriting. Tizim sertifikatni avval shablonga joylashtiradi, keyin QR va raqam qo‘shadi."
      />
      <CertificateGenerator />
    </div>
  )
}
