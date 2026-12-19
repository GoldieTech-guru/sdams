import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UploadForm from './UploadForm';
import { uploadDocument } from '../../api/documents';
import { listAppointments } from '../../api/appointments';
import { MAX_UPLOAD_BYTES } from '../../utils/files';

vi.mock('../../api/documents', () => ({ uploadDocument: vi.fn() }));
vi.mock('../../api/appointments', () => ({ listAppointments: vi.fn() }));

const pdf = () => new File(['%PDF-1.4'], 'id.pdf', { type: 'application/pdf' });
// userEvent normally ignores files the input's "accept" list would refuse. We want to test our own message.
const setup = () => userEvent.setup({ applyAccept: false });

beforeEach(() => {
  vi.clearAllMocks();
  listAppointments.mockResolvedValue({ appointments: [], meta: { total: 0 } });
  uploadDocument.mockResolvedValue({ id: 'doc-1' });
});

describe('UploadForm', () => {
  it('asks for a document type before uploading', async () => {
    const user = setup();
    render(<UploadForm />);

    await user.upload(screen.getByLabelText('File'), pdf());
    await user.click(screen.getByRole('button', { name: 'Upload document' }));

    expect(await screen.findByText('Choose a document type.')).toBeInTheDocument();
    expect(uploadDocument).not.toHaveBeenCalled();
  });

  it('refuses a file that is too large, before contacting the server', async () => {
    const user = setup();
    render(<UploadForm />);
    const big = new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'big.pdf', { type: 'application/pdf' });

    await user.selectOptions(screen.getByLabelText('Document type'), 'IDENTIFICATION');
    await user.upload(screen.getByLabelText('File'), big);
    await user.click(screen.getByRole('button', { name: 'Upload document' }));

    expect(await screen.findByText(/too large/i)).toBeInTheDocument();
    expect(uploadDocument).not.toHaveBeenCalled();
  });

  it('refuses an unsupported file type', async () => {
    const user = setup();
    render(<UploadForm />);
    const exe = new File(['MZ'], 'setup.exe', { type: 'application/x-msdownload' });

    await user.selectOptions(screen.getByLabelText('Document type'), 'OTHER');
    await user.upload(screen.getByLabelText('File'), exe);

    expect(await screen.findByText(/only pdf, jpeg, and png/i)).toBeInTheDocument();
  });

  it('uploads a valid file and reports success', async () => {
    const user = setup();
    const onUploaded = vi.fn();
    render(<UploadForm onUploaded={onUploaded} />);
    const file = pdf();

    await user.selectOptions(screen.getByLabelText('Document type'), 'IDENTIFICATION');
    await user.upload(screen.getByLabelText('File'), file);
    await user.click(screen.getByRole('button', { name: 'Upload document' }));

    await vi.waitFor(() => expect(onUploaded).toHaveBeenCalledWith({ id: 'doc-1' }));
    expect(uploadDocument).toHaveBeenCalledWith({ file, category: 'IDENTIFICATION' });
  });

  it('sends the replaced document\'s id for a replacement, with no type chooser', async () => {
    const user = setup();
    render(<UploadForm replaces={{ id: 'old-1' }} />);
    const file = pdf();

    expect(screen.queryByLabelText('Document type')).not.toBeInTheDocument();
    await user.upload(screen.getByLabelText('File'), file);
    await user.click(screen.getByRole('button', { name: 'Upload replacement' }));

    await vi.waitFor(() => expect(uploadDocument).toHaveBeenCalledWith({ file, replacesId: 'old-1' }));
  });

  it('shows the server\'s message when the upload fails', async () => {
    const user = setup();
    uploadDocument.mockRejectedValue({
      response: { status: 415, data: { error: { code: 'UNSUPPORTED_FILE_TYPE', message: 'Only PDF, JPEG, and PNG files are accepted.' } } },
    });
    render(<UploadForm />);

    await user.selectOptions(screen.getByLabelText('Document type'), 'OTHER');
    await user.upload(screen.getByLabelText('File'), pdf());
    await user.click(screen.getByRole('button', { name: 'Upload document' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only PDF, JPEG, and PNG files are accepted.');
  });
});