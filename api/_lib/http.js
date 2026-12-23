// Tiny helpers shared by the API functions.

const { ObjectId } = require('mongodb')

function send(res, status, body) {
  res.status(status).json(body)
}

// Wraps a handler: restricts the HTTP methods and turns unexpected errors into a generic 500.
// Details go to the function logs only, never to the client.
function route(methods, handler) {
  return async (req, res) => {
    if (!methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '))
      return send(res, 405, { error: 'Method not allowed' })
    }
    try {
      await handler(req, res)
    } catch (error) {
      console.error(`${req.method} ${req.url} failed:`, error)
      send(res, 500, { error: 'Something went wrong' })
    }
  }
}

function toObjectId(id) {
  return typeof id === 'string' && ObjectId.isValid(id) && String(new ObjectId(id)) === id
    ? new ObjectId(id)
    : null
}

module.exports = { send, route, toObjectId }
