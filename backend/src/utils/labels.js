const CATEGORY_LABELS = {
  IDENTIFICATION: 'identification document',
  ACADEMIC_CERTIFICATE: 'academic certificate',
  PROOF_OF_ADDRESS: 'proof of address',
  OTHER: 'document',
};

const categoryLabel = (category) => CATEGORY_LABELS[category] || 'document';

module.exports = { categoryLabel };
