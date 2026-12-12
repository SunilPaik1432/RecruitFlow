import { useState } from 'react'
import { Save } from 'lucide-react'
import toast from 'react-hot-toast'
import api, { getApiError } from '../api/http.js'
import { parseSkillList } from '../api/records.js'
import { RecordDialog } from '../components/RecordUi.jsx'

export default function JobFormDialog({ job, onClose, onSaved }) {
  const editing = Boolean(job)
  const [values, setValues] = useState({
    title: job?.title || '',
    department: job?.department || '',
    location: job?.location || '',
    description: job?.description || '',
    status: job?.status || 'open',
    requiredSkills: job?.requiredSkills?.join(', ') || '',
    preferredSkills: job?.preferredSkills?.join(', ') || '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [saving, setSaving] = useState(false)

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    const requiredSkills = parseSkillList(values.requiredSkills)
    const preferredSkills = parseSkillList(values.preferredSkills)
    if ([requiredSkills, preferredSkills].some((skills) => skills.length > 40 || skills.some((skill) => skill.length > 50))) {
      setErrorMessage('Each skill list supports up to 40 skills, 50 characters each.')
      return
    }

    const payload = {
      title: values.title.trim(),
      department: values.department.trim(),
      location: values.location.trim(),
      description: values.description,
      status: values.status,
      requiredSkills,
      preferredSkills,
    }

    setSaving(true)
    try {
      const response = editing
        ? await api.patch(`/jobs/${job._id}`, payload)
        : await api.post('/jobs', payload)
      toast.success(editing ? 'Job updated.' : 'Job created.')
      onSaved(response.data.data)
    } catch (error) {
      setErrorMessage(getApiError(error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <RecordDialog
      title={editing ? 'Edit job' : 'Create a job'}
      labelledBy="job-dialog-title"
      onClose={onClose}
    >
      <form className="record-form" onSubmit={handleSubmit}>
        {errorMessage && <div className="form-alert" role="alert">{errorMessage}</div>}
        <div className="form-grid two-columns">
          <label className="form-field span-two">
            <span>Job title <b aria-hidden="true">*</b></span>
            <input autoFocus name="title" value={values.title} onChange={(event) => update('title', event.target.value)} required maxLength={120} />
          </label>
          <label className="form-field">
            <span>Department</span>
            <input name="department" value={values.department} onChange={(event) => update('department', event.target.value)} maxLength={100} />
          </label>
          <label className="form-field">
            <span>Location</span>
            <input name="location" value={values.location} onChange={(event) => update('location', event.target.value)} maxLength={100} />
          </label>
          <label className="form-field">
            <span>Status</span>
            <select name="status" value={values.status} onChange={(event) => update('status', event.target.value)}>
              <option value="open">Open</option>
              <option value="paused">Paused</option>
              <option value="closed">Closed</option>
            </select>
          </label>
        </div>
        <label className="form-field">
          <span>Job description</span>
          <textarea name="description" rows="4" value={values.description} onChange={(event) => update('description', event.target.value)} maxLength={5000} />
        </label>
        <label className="form-field">
          <span>Required skills</span>
          <textarea name="requiredSkills" rows="2" value={values.requiredSkills} onChange={(event) => update('requiredSkills', event.target.value)} placeholder="React, Node.js, MongoDB" />
          <small>Separate skills with commas. These skills are used for matching.</small>
        </label>
        <label className="form-field">
          <span>Preferred skills</span>
          <textarea name="preferredSkills" rows="2" value={values.preferredSkills} onChange={(event) => update('preferredSkills', event.target.value)} placeholder="AWS, Docker" />
        </label>
        <div className="dialog-actions">
          <button className="button button-secondary" type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={saving}>
            <Save size={16} aria-hidden="true" />
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create job'}
          </button>
        </div>
      </form>
    </RecordDialog>
  )
}
