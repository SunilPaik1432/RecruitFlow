import { useState } from 'react'
import { Save } from 'lucide-react'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { parseSkillList } from '../api/records.js'
import { RecordDialog } from '../components/RecordUi.jsx'

export default function CandidateFormDialog({ candidate, onClose, onSaved }) {
  const editing = Boolean(candidate)
  const [values, setValues] = useState({
    firstName: candidate?.firstName || '',
    lastName: candidate?.lastName || '',
    email: candidate?.email || '',
    phone: candidate?.phone || '',
    experienceYears: candidate?.experienceYears ?? '',
    location: candidate?.location || '',
    notes: candidate?.notes || '',
    skills: candidate?.skills?.join(', ') || '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [saving, setSaving] = useState(false)

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    const skills = parseSkillList(values.skills)
    if (skills.length > 40 || skills.some((skill) => skill.length > 50)) {
      setErrorMessage('Add no more than 40 skills, each 50 characters or fewer.')
      return
    }

    const payload = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      location: values.location.trim(),
      notes: values.notes,
      skills,
    }
    if (values.experienceYears !== '') payload.experienceYears = Number(values.experienceYears)

    setSaving(true)
    try {
      const response = editing
        ? await api.patch(`/candidates/${candidate._id}`, payload)
        : await api.post('/candidates', payload)
      toast.success(editing ? 'Candidate updated.' : 'Candidate added.')
      onSaved(response.data.data)
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <RecordDialog
      title={editing ? 'Edit candidate' : 'Add a candidate'}
      labelledBy="candidate-dialog-title"
      onClose={onClose}
    >
      <form className="record-form" onSubmit={handleSubmit}>
        {errorMessage && <div className="form-alert" role="alert">{errorMessage}</div>}
        <div className="form-grid two-columns">
          <label className="form-field">
            <span>First name <b aria-hidden="true">*</b></span>
            <input autoFocus name="firstName" value={values.firstName} onChange={(event) => update('firstName', event.target.value)} required maxLength={80} />
          </label>
          <label className="form-field">
            <span>Last name <b aria-hidden="true">*</b></span>
            <input name="lastName" value={values.lastName} onChange={(event) => update('lastName', event.target.value)} required maxLength={80} />
          </label>
          <label className="form-field">
            <span>Email <b aria-hidden="true">*</b></span>
            <input autoComplete="email" name="email" type="email" value={values.email} onChange={(event) => update('email', event.target.value)} required maxLength={254} />
          </label>
          <label className="form-field">
            <span>Phone</span>
            <input autoComplete="tel" name="phone" type="tel" value={values.phone} onChange={(event) => update('phone', event.target.value)} maxLength={32} />
          </label>
          <label className="form-field">
            <span>Location</span>
            <input name="location" value={values.location} onChange={(event) => update('location', event.target.value)} maxLength={100} />
          </label>
          <label className="form-field">
            <span>Experience (years)</span>
            <input name="experienceYears" type="number" min="0" max="80" step="0.1" value={values.experienceYears} onChange={(event) => update('experienceYears', event.target.value)} />
          </label>
        </div>
        <label className="form-field">
          <span>Skills</span>
          <textarea name="skills" rows="2" value={values.skills} onChange={(event) => update('skills', event.target.value)} placeholder="React, Node.js, MongoDB" />
          <small>Separate skills with commas. Up to 40 skills, 50 characters each.</small>
        </label>
        <label className="form-field">
          <span>Recruiter notes</span>
          <textarea name="notes" rows="3" value={values.notes} onChange={(event) => update('notes', event.target.value)} maxLength={3000} placeholder="Relevant context for your team" />
        </label>
        <div className="dialog-actions">
          <button className="button button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={saving}>
            <Save size={16} aria-hidden="true" />
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add candidate'}
          </button>
        </div>
      </form>
    </RecordDialog>
  )
}
