function getHealth(_req, res) {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'sdams-api',
      timestamp: new Date().toISOString(),
    },
  });
}

module.exports = { getHealth };
