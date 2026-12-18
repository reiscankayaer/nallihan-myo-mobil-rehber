/*
================================================================================
DOSYA: admin/src/pages/Yonetim.jsx
NE YAPAR?
  Okul Yönetimi ve Kadro sayfasıdır. Kişiler "Akademik Kadro" ve "Okul
  Yönetimi ve İdari Kadro" başlıkları altında sade kartlar hâlinde listelenir.
  "Yeni Kişi" ve kartlardaki "Düzenle" aynı formu ortadaki pencerede
  (FormModal) açar; silme iki adımlıdır.

VERİ AKIŞI:
  - 'staff' koleksiyonu onSnapshot ile dinlenir; sıra no, sonra ada göre dizilir.
  - "Tam Resmi Kadroyu Yükle" OFFICIAL_STAFF listesini sabit belge kimlikleriyle
    setDoc(merge) olarak yazar; yalnızca düğmeye basılınca çalışır.
  - "Yönetim Görevi" (leadership: 'mudur' | 'mudur_yardimcisi' | '') formdan
    değiştirilir. Uygulama müdürü ve yardımcılarını bu alandan okur ve
    Yönetim sekmesinin en üstünde gösterir.
================================================================================
*/
import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { DownloadCloud, Pencil, Phone, Plus } from 'lucide-react'
import FormModal from '../components/FormModal.jsx'
import PageHeader from '../components/PageHeader.jsx'
import RecordCard from '../components/RecordCard.jsx'
import StatusMessage from '../components/StatusMessage.jsx'
import {
  BTN_DANGER,
  BTN_DANGER_ARMED,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_SMALL,
  CHIP,
  CHIP_ACCENT,
  FIELD,
  HINT,
  LABEL,
} from '../components/ui.js'
import { db } from '../firebase.js'

const SWITCHBOARD = '0312 785 60 60'

const EMPTY = {
  category: 'yonetim',
  title: '',
  name: '',
  roleTitle: '',
  department: '',
  extension: '',
  email: '',
  avesisUrl: '',
  leadership: '',
  order: '',
}

const LEADERSHIP_OPTIONS = [
  { id: '', label: 'Yok' },
  { id: 'mudur', label: 'Yüksekokul Müdürü' },
  { id: 'mudur_yardimcisi', label: 'Müdür Yardımcısı' },
]
const LEADERSHIP_LABELS = Object.fromEntries(LEADERSHIP_OPTIONS.filter((o) => o.id).map((o) => [o.id, o.label]))

const GROUPS = [
  { id: 'akademisyen', label: 'Akademik Kadro' },
  { id: 'yonetim', label: 'Okul Yönetimi ve İdari Kadro' },
]

const OFFICIAL_STAFF = [
  // Bilgisayar Programcılığı Programı
  {
    docId: 'ayhan-aydin',
    category: 'akademisyen',
    title: 'Dr. Öğr. Üyesi',
    name: 'Ayhan Aydın',
    roleTitle: 'Öğretim Üyesi',
    department: 'Bilgisayar Programcılığı Programı',
    extension: '113',
    email: 'ayaydin@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ayaydin',
    leadership: 'mudur',
    order: 10,
  },
  {
    docId: 'ufuk-tanyeri',
    category: 'akademisyen',
    title: 'Öğr. Gör. Dr.',
    name: 'Ufuk Tanyeri',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Bilgisayar Programcılığı Programı',
    extension: '120',
    email: 'ufuktanyeri@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ufuktanyeri',
    order: 20,
  },
  {
    docId: 'salih-erdurucan',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Salih Erdurucan',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Bilgisayar Programcılığı Programı',
    extension: '122',
    email: 'serdurucan@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/serdurucan',
    order: 30,
  },
  // Elektronik Teknolojisi Programı
  {
    docId: 'taner-dindar',
    category: 'akademisyen',
    title: 'Öğr. Gör. Dr.',
    name: 'Taner Dindar',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektronik Teknolojisi Programı',
    extension: '126',
    email: 'tdindar@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/tdindar',
    order: 40,
  },
  {
    docId: 'helin-kahriman',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Helin Kahrıman',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektronik Teknolojisi Programı',
    extension: '117',
    email: 'helinkahriman@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/helinkahriman',
    leadership: 'mudur_yardimcisi',
    order: 50,
  },
  {
    docId: 'emre-alp',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Emre Alp',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektronik Teknolojisi Programı',
    extension: '130',
    email: 'ealp@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ealp',
    leadership: 'mudur_yardimcisi',
    order: 60,
  },
  // Yenilenebilir Enerji Teknikerliği Programı
  {
    docId: 'kuray-yurtbay',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Kuray Yurtbay',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Yenilenebilir Enerji Teknikerliği Programı',
    extension: '117',
    email: 'kurayyurtbay@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/kurayyurtbay',
    order: 70,
  },
  {
    docId: 'ruveyda-nur-kaplan',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Rüveyda Nur Kaplan',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Yenilenebilir Enerji Teknikerliği Programı',
    extension: '117',
    email: 'ruveydanurkaplan@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/ruveydanurkaplan',
    order: 80,
  },
  // Elektrik Enerjisi Üretim, İletim ve Dağıtımı Programı
  {
    docId: 'izzet-yavuz',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'İzzet Yavuz',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektrik Enerjisi Üretim, İletim ve Dağıtımı Programı',
    extension: '117',
    email: 'izzetyavuz@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/izzetyavuz',
    order: 90,
  },
  {
    docId: 'guney-ugurlu',
    category: 'akademisyen',
    title: 'Öğr. Gör.',
    name: 'Güney Uğurlu',
    roleTitle: 'Öğretim Görevlisi',
    department: 'Elektrik Enerjisi Üretim, İletim ve Dağıtımı Programı',
    extension: '117',
    email: 'gugurlu@ankara.edu.tr',
    avesisUrl: 'https://avesis.ankara.edu.tr/gugurlu',
    order: 100,
  },
  // İdari Kadro ve Birimler
  {
    docId: 'hayrettin-portakal',
    category: 'yonetim',
    title: '',
    name: 'Hayrettin Portakal',
    roleTitle: 'Yüksekokul Sekreteri Vekili / Mali İşler',
    department: 'Bilgisayar İşletmeni',
    extension: '112 / 119',
    email: 'portakal@ankara.edu.tr',
    avesisUrl: '',
    order: 10,
  },
  {
    docId: 'selcuk-vefa-koksal',
    category: 'yonetim',
    title: '',
    name: 'Selçuk Vefa Köksal',
    roleTitle: 'Öğrenci İşleri',
    department: 'Büro Personeli',
    extension: '114',
    email: '',
    avesisUrl: '',
    order: 20,
  },
  {
    docId: 'sabire-sapmaz',
    category: 'yonetim',
    title: '',
    name: 'Sabire Sapmaz',
    roleTitle: 'Personel İşleri',
    department: 'Sürekli İşçi',
    extension: '111',
    email: '',
    avesisUrl: '',
    order: 30,
  },
]

function writeError(code) {
  if (code === 'permission-denied') return 'Firestore yazmayı reddetti. Oturum yetkisini kontrol edin.'
  if (code === 'unavailable') return 'Bağlantı kurulamadı. Yeniden deneyin.'
  return 'Kayıt tamamlanamadı.'
}

function sortStaff(items) {
  return [...items].sort((a, b) => {
    const orderDiff = (a.order ?? 0) - (b.order ?? 0)
    if (orderDiff !== 0) return orderDiff
    return String(a.name || '').localeCompare(String(b.name || ''), 'tr')
  })
}

function formFrom(item) {
  if (!item) return EMPTY
  return {
    category: item.category === 'akademisyen' ? 'akademisyen' : 'yonetim',
    title: typeof item.title === 'string' ? item.title : '',
    name: typeof item.name === 'string' ? item.name : '',
    roleTitle: typeof item.roleTitle === 'string' ? item.roleTitle : '',
    department: typeof item.department === 'string' ? item.department : '',
    extension: typeof item.extension === 'string' ? item.extension : '',
    email: typeof item.email === 'string' ? item.email : '',
    avesisUrl: typeof item.avesisUrl === 'string' ? item.avesisUrl : '',
    leadership: LEADERSHIP_LABELS[item.leadership] ? item.leadership : '',
    order: Number.isFinite(item.order) ? String(item.order) : '',
  }
}

function payloadFrom(form) {
  const category = form.category === 'akademisyen' ? 'akademisyen' : form.category === 'yonetim' ? 'yonetim' : ''
  const title = form.title.trim().slice(0, 80)
  const name = form.name.trim().slice(0, 120)
  const roleTitle = form.roleTitle.trim().slice(0, 120)
  const department = form.department.trim().slice(0, 140)
  const extension = form.extension.trim().slice(0, 40)
  const email = form.email.trim().slice(0, 160)
  const avesisUrl = form.avesisUrl.trim().slice(0, 240)
  const leadership = LEADERSHIP_LABELS[form.leadership] ? form.leadership : ''
  const orderText = form.order.trim()
  const order = orderText === '' ? 0 : Number(orderText)

  if (!category) return { error: 'Kategori seçin.' }
  if (!name) return { error: 'Ad soyad zorunludur.' }
  if (!Number.isInteger(order) || order < 0 || order > 9999) {
    return { error: 'Sıra no 0 ile 9999 arasında bir tam sayı olmalıdır.' }
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'E-posta boş kalabilir. Doluysa geçerli bir adres olmalıdır.' }
  }
  if (avesisUrl && !/^https?:\/\//i.test(avesisUrl)) {
    return { error: 'AVESİS bağlantısı https:// ile başlamalıdır.' }
  }
  return { payload: { category, title, name, roleTitle, department, extension, email, avesisUrl, leadership, order } }
}

function StaffFields({ form, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className={LABEL}>
        Kategori
        <select className={FIELD} value={form.category} onChange={(e) => onChange('category', e.target.value)}>
          <option value="akademisyen">Akademik Kadro</option>
          <option value="yonetim">Okul Yönetimi / İdari Kadro</option>
        </select>
      </label>
      <label className={LABEL}>
        Unvan
        <input className={FIELD} value={form.title} maxLength={80} placeholder="Prof. Dr., Dr. Öğr. Üyesi, Öğr. Gör." onChange={(e) => onChange('title', e.target.value)} />
      </label>
      <label className={`${LABEL} sm:col-span-2`}>
        Ad Soyad
        <input className={FIELD} value={form.name} maxLength={120} onChange={(e) => onChange('name', e.target.value)} />
      </label>
      <label className={`${LABEL} sm:col-span-2`}>
        Yönetim Görevi
        <select className={FIELD} value={form.leadership} onChange={(e) => onChange('leadership', e.target.value)}>
          {LEADERSHIP_OPTIONS.map((option) => (
            <option key={option.id || 'yok'} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <span className={HINT}>Müdür ve müdür yardımcıları uygulamada Yönetim sekmesinin en üstünde gösterilir.</span>
      </label>
      <label className={LABEL}>
        Görev / Pozisyon
        <input className={FIELD} value={form.roleTitle} maxLength={120} placeholder="MYO Müdürü, Öğrenci İşleri, Öğretim Görevlisi" onChange={(e) => onChange('roleTitle', e.target.value)} />
      </label>
      <label className={LABEL}>
        Program / Birim
        <input className={FIELD} value={form.department} maxLength={140} onChange={(e) => onChange('department', e.target.value)} />
      </label>
      <label className={LABEL}>
        Dahili Telefon
        <input className={FIELD} value={form.extension} maxLength={40} placeholder="Örn. 113 veya 112 / 119" onChange={(e) => onChange('extension', e.target.value)} />
        <span className={HINT}>Santral: {SWITCHBOARD}</span>
      </label>
      <label className={LABEL}>
        E-posta Adresi
        <input className={FIELD} type="email" value={form.email} maxLength={160} onChange={(e) => onChange('email', e.target.value)} />
      </label>
      <label className={LABEL}>
        AVESİS Özgeçmiş Linki (Opsiyonel)
        <input className={FIELD} type="url" value={form.avesisUrl} maxLength={240} placeholder="https://avesis.ankara.edu.tr/..." onChange={(e) => onChange('avesisUrl', e.target.value)} />
      </label>
      <label className={LABEL}>
        Sıra No
        <input className={FIELD} inputMode="numeric" value={form.order} placeholder="Küçük sayı üstte görünür" onChange={(e) => onChange('order', e.target.value)} />
        <span className={HINT}>0 ile 9999 arasında tam sayı; boşsa 0.</span>
      </label>
    </div>
  )
}

function StaffRecord({ item, onNotice }) {
  const [open, setOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [form, setForm] = useState(() => formFrom(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  function openEditor() {
    setForm(formFrom(item))
    setError('')
    setDirty(false)
    setOpen(true)
  }

  async function handleSave(event) {
    event.preventDefault()
    const next = payloadFrom(form)
    if (next.error) {
      setError(next.error)
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'staff', item.id), next.payload)
      onNotice('Başarıyla Güncellendi')
      setError('')
      setDirty(false)
      setOpen(false)
    } catch (err) {
      setError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!pendingDelete) {
      setPendingDelete(true)
      return
    }
    try {
      await deleteDoc(doc(db, 'staff', item.id))
      onNotice('Kayıt silindi')
    } catch (err) {
      setError(writeError(err?.code))
    }
  }

  const label = [item.title, item.name].filter(Boolean).join(' ') || 'Adsız kayıt'
  const subtitle = [item.department || item.roleTitle, item.extension ? `Dahili: ${item.extension}` : '', item.email]
    .filter(Boolean)
    .join(' · ')

  return (
    <RecordCard
      title={label}
      badges={
        <>
          {LEADERSHIP_LABELS[item.leadership] ? (
            <span className={CHIP_ACCENT}>{LEADERSHIP_LABELS[item.leadership]}</span>
          ) : null}
          {item.roleTitle && item.department ? <span className={CHIP}>{item.roleTitle}</span> : null}
        </>
      }
      meta={subtitle}
      actions={
        <>
          <button type="button" className={BTN_SMALL} onClick={openEditor}>
            <Pencil size={14} aria-hidden="true" /> Düzenle
          </button>
          <button type="button" className={pendingDelete ? BTN_DANGER_ARMED : BTN_DANGER} onClick={handleDelete}>
            {pendingDelete ? 'Silmeyi onayla' : 'Sil'}
          </button>
        </>
      }
    >
      {error && !open ? (
        <div className="mt-3">
          <StatusMessage tone="error">{error}</StatusMessage>
        </div>
      ) : null}
      <FormModal
        open={open}
        title="Kaydı düzenle"
        description={label}
        onClose={() => {
          setError('')
          setOpen(false)
        }}
        onSubmit={handleSave}
        submitLabel="Değişiklikleri Kaydet"
        savingLabel="Kaydediliyor"
        saving={saving}
        dirty={dirty}
      >
        <StaffFields
          form={form}
          onChange={(key, value) => {
            setError('')
            setDirty(true)
            setForm((current) => ({ ...current, [key]: value }))
          }}
        />
        <StatusMessage tone="error">{error}</StatusMessage>
      </FormModal>
    </RecordCard>
  )
}

export default function Yonetim() {
  const [form, setForm] = useState(EMPTY)
  const [createOpen, setCreateOpen] = useState(false)
  const [createDirty, setCreateDirty] = useState(false)
  const [items, setItems] = useState([])
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [seeding, setSeeding] = useState(false)

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'staff'),
      (snapshot) => {
        setItems(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
        setLoadError('')
      },
      () => setLoadError('Personel listesi okunamadı.'),
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function handleSeedOfficial() {
    setSeeding(true)
    setFormError('')
    try {
      await Promise.all(
        OFFICIAL_STAFF.map(({ docId, ...payload }) =>
          setDoc(doc(db, 'staff', docId), { ...payload, createdAtMs: Date.now() }, { merge: true }),
        ),
      )
      setNotice('Nallıhan MYO tam kadrosu (10 akademisyen + 3 idari = 13 kişi) Firestore’a yüklendi.')
    } catch (err) {
      setFormError(writeError(err?.code))
    } finally {
      setSeeding(false)
    }
  }

  async function handleCreate(event) {
    event.preventDefault()
    const next = payloadFrom(form)
    if (next.error) {
      setFormError(next.error)
      return
    }
    setSaving(true)
    try {
      await addDoc(collection(db, 'staff'), { ...next.payload, createdAtMs: Date.now() })
      setForm(EMPTY)
      setNotice('Başarıyla Eklendi')
      setFormError('')
      setCreateDirty(false)
      setCreateOpen(false)
    } catch (err) {
      setFormError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageHeader
        title="Okul Yönetimi ve Kadro"
        count={items.length ? `${items.length} kişi` : ''}
        description={
          <span className="inline-flex items-center gap-1.5">
            <Phone size={14} className="shrink-0 text-secondary" aria-hidden="true" />
            Okul Santrali: {SWITCHBOARD} (tüm dahili numaralar bu santral üzerinden bağlanır)
          </span>
        }
      >
        <button type="button" disabled={seeding} onClick={handleSeedOfficial} className={BTN_SECONDARY}>
          <DownloadCloud size={16} aria-hidden="true" />
          {seeding ? 'Yükleniyor...' : 'Tam Resmi Kadroyu Yükle (13 Kişi)'}
        </button>
        <button
          type="button"
          className={BTN_PRIMARY}
          onClick={() => {
            setFormError('')
            setCreateOpen(true)
          }}
        >
          <Plus size={16} aria-hidden="true" /> Yeni Kişi
        </button>
      </PageHeader>

      <StatusMessage tone="success">{notice}</StatusMessage>
      <StatusMessage tone="error">{loadError}</StatusMessage>
      {!createOpen ? <StatusMessage tone="error">{formError}</StatusMessage> : null}

      {GROUPS.map((group) => {
        const rows = sortStaff(
          items.filter((item) => (item.category === 'akademisyen' ? 'akademisyen' : 'yonetim') === group.id),
        )
        return (
          <section key={group.id} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-slate-700">
              {group.label} <span className="font-normal text-slate-500">({rows.length})</span>
            </h2>
            {rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-sm text-slate-600">
                Bu başlıkta kayıt yok.
              </p>
            ) : null}
            <ul className="flex flex-col gap-3">
              {rows.map((item) => (
                <StaffRecord key={`${item.id}-${item.createdAtMs || 0}`} item={item} onNotice={setNotice} />
              ))}
            </ul>
          </section>
        )
      })}

      <FormModal
        open={createOpen}
        title="Yeni kişi"
        description="Ad soyad zorunludur; kategori kişinin hangi listede görüneceğini belirler."
        onClose={() => {
          setFormError('')
          setCreateOpen(false)
        }}
        onSubmit={handleCreate}
        submitLabel="Kaydı ekle"
        savingLabel="Kaydediliyor"
        saving={saving}
        dirty={createDirty}
      >
        <StaffFields
          form={form}
          onChange={(key, value) => {
            setFormError('')
            setCreateDirty(true)
            setForm((current) => ({ ...current, [key]: value }))
          }}
        />
        <StatusMessage tone="error">{formError}</StatusMessage>
      </FormModal>
    </div>
  )
}
