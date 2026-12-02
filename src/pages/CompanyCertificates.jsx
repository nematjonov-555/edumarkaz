import { PageHeader } from '../components/ui.jsx'
import CertificateGenerator from '../components/CertificateGenerator.jsx'
import { useLanguage } from '../lib/language.jsx'

export default function CompanyCertificates() {
  const { t } = useLanguage()
  return (
    <div>
      <PageHeader
        eyebrow={t('Boshqaruv')}
        title={t('Sertifikatlar')}
        description={t('Shablon yuklang, o‘quvchi ismi va bitirgan yo‘nalishini kiriting. Tizim sertifikatni avval shablonga joylashtiradi, keyin QR va raqam qo‘shadi.')}
      />
      <CertificateGenerator />
    </div>
  )
}
