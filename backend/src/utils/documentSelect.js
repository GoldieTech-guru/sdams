// What a document looks like in API responses.
// Note what is NOT here: storageKey (internal) and sha256.
// withApplicant is the staff view: it adds who uploaded it and who is reviewing it.
function documentSelect({ withApplicant = false, withReviews = false } = {}) {
  const version = { select: { id: true, version: true, status: true } };
  return {
    id: true,
    category: true,
    originalName: true,
    sizeBytes: true,
    contentType: true,
    status: true,
    version: true,
    isCurrent: true,
    appointmentId: true,
    uploadedAt: true,
    updatedAt: true,
    replaces: version,
    replacedBy: version,
    ...(withApplicant
      ? {
          applicant: { select: { id: true, fullName: true, email: true } },
          assignedOfficer: { select: { id: true, fullName: true } },
        }
      : {}),
    ...(withReviews
      ? {
          reviews: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              previousStatus: true,
              newStatus: true,
              note: true,
              createdAt: true,
              reviewer: { select: { role: true, fullName: true } },
            },
          },
        }
      : {}),
  };
}

// Applicants see the reviewer's role; staff also see the reviewer's name.
function presentDocument(document, { staff = false } = {}) {
  if (!document.reviews) return document;
  return {
    ...document,
    reviews: document.reviews.map((r) => ({
      id: r.id,
      previousStatus: r.previousStatus,
      newStatus: r.newStatus,
      note: r.note,
      createdAt: r.createdAt,
      reviewerRole: r.reviewer ? r.reviewer.role : null,
      ...(staff && r.reviewer ? { reviewerName: r.reviewer.fullName } : {}),
    })),
  };
}

module.exports = { documentSelect, presentDocument };
