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
import { DownloadCloud, Phone } from 'lucide-react'
import AccordionSection from '../components/AccordionSection.jsx'
import { db } from '../firebase.js'

const FIELD =
  'h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500'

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
  order: '',
}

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
  return { payload: { category, title, name, roleTitle, department, extension, email, avesisUrl, order } }
}

function StaffFields({ form, onChange }) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Kategori
        <select className={FIELD} value={form.category} onChange={(e) => onChange('category', e.target.value)}>
          <option value="akademisyen">Akademik Kadro</option>
          <option value="yonetim">Okul Yönetimi / İdari Kadro</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Unvan
        <input className={FIELD} value={form.title} maxLength={80} placeholder="Prof. Dr., Dr. Öğr. Üyesi, Öğr. Gör." onChange={(e) => onChange('title', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Ad Soyad
        <input className={FIELD} value={form.name} maxLength={120} onChange={(e) => onChange('name', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Görev / Pozisyon
        <input className={FIELD} value={form.roleTitle} maxLength={120} placeholder="MYO Müdürü, Öğrenci İşleri, Öğretim Görevlisi" onChange={(e) => onChange('roleTitle', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Program / Birim
        <input className={FIELD} value={form.department} maxLength={140} onChange={(e) => onChange('department', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Dahili Telefon (Santral: {SWITCHBOARD})
        <input className={FIELD} value={form.extension} maxLength={40} placeholder="Örn. 113 veya 112 / 119" onChange={(e) => onChange('extension', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        E-posta Adresi
        <input className={FIELD} type="email" value={form.email} maxLength={160} onChange={(e) => onChange('email', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        AVESİS Özgeçmiş Linki (Opsiyonel)
        <input className={FIELD} type="url" value={form.avesisUrl} maxLength={240} placeholder="https://avesis.ankara.edu.tr/..." onChange={(e) => onChange('avesisUrl', e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Sıra No
        <input className={FIELD} inputMode="numeric" value={form.order} placeholder="Küçük sayı üstte görünür" onChange={(e) => onChange('order', e.target.value)} />
      </label>
    </>
  )
}

function StaffRecord({ item, onNotice }) {
  const [form, setForm] = useState(() => formFrom(item))
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setForm(formFrom(item))
  }, [item])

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
  const group = GROUPS.find((entry) => entry.id === item.category)

  return (
    <AccordionSection title={label} badge={group?.label || 'Okul Yönetimi'} subtitle={subtitle}>
      <form className="flex flex-col gap-4" onSubmit={handleSave}>
        <StaffFields
          form={form}
          onChange={(key, value) => {
            setError('')
            setForm((current) => ({ ...current, [key]: value }))
          }}
        />
        {error ? <p className="text-sm font-medium text-red-700" role="alert">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
            {saving ? 'Kaydediliyor' : 'Değişiklikleri Kaydet'}
          </button>
          <button type="button" className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800" onClick={handleDelete}>
            {pendingDelete ? 'Silmeyi onayla' : 'Sil'}
          </button>
        </div>
      </form>
    </AccordionSection>
  )
}

export default function Yonetim() {
  const [form, setForm] = useState(EMPTY)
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
    } catch (err) {
      setFormError(writeError(err?.code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Okul Yönetimi ve Kadro</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Phone size={13} className="text-secondary" />
            Okul Santrali: {SWITCHBOARD} (tüm dahili numaralar bu santral üzerinden bağlanır)
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedOfficial}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-secondary px-4 text-sm font-semibold text-primary shadow-sm hover:opacity-90 disabled:opacity-60"
        >
          <DownloadCloud size={16} />
          {seeding ? 'Yükleniyor...' : 'Tam Resmi Kadroyu Yükle (13 Kişi)'}
        </button>
      </div>

      {notice ? (
        <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-800" role="status">
          {notice}
        </p>
      ) : null}
      {loadError ? <p className="text-sm font-medium text-red-700" role="alert">{loadError}</p> : null}

      <AccordionSection title="+ Yeni Kayıt Ekle">
        <form className="flex flex-col gap-4" onSubmit={handleCreate}>
          <StaffFields
            form={form}
            onChange={(key, value) => {
              setFormError('')
              setForm((current) => ({ ...current, [key]: value }))
            }}
          />
          {formError ? <p className="text-sm font-medium text-red-700" role="alert">{formError}</p> : null}
          <button type="submit" disabled={saving} className="h-11 rounded-md bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
            {saving ? 'Kaydediliyor' : 'Kaydı ekle'}
          </button>
        </form>
      </AccordionSection>

      {GROUPS.map((group) => {
        const rows = sortStaff(
          items.filter((item) => (item.category === 'akademisyen' ? 'akademisyen' : 'yonetim') === group.id),
        )
        return (
          <div key={group.id} className="mt-4 flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-wide text-secondary">
              {group.label} ({rows.length})
            </h2>
            {rows.length === 0 ? <p className="text-sm text-slate-600">Bu başlıkta kayıt yok.</p> : null}
            {rows.map((item) => (
              <StaffRecord key={item.id} item={item} onNotice={setNotice} />
            ))}
          </div>
        )
      })}
    </div>
  )
}
