# ExpressGuard Local

Small, dependency-free middleware helpers for Express APIs: declarative request validation, request correlation IDs, and safe error responses. Designed for learners and small teams who want explicit beginner-friendly validation without adding a runtime dependency to these helpers.

This is **not** a security scanner, complete validation library, or replacement for Express security best practices.

## Requirements

Node.js 20+. The helpers use the standard Express middleware interface. The example app requires Express 5; the unit tests run without installing Express.

## Quick start

```bash
npm test
npm install express@5 --no-save
node examples/server.js
```

Try the example with an API client or curl:

```bash
curl -i http://127.0.0.1:3000/students -H "Content-Type: application/json" -d '{"name":"Jane","marks":90}'
curl -i http://127.0.0.1:3000/students -H "Content-Type: application/json" -d '{"name":"J","marks":101}'
```

Expected results: HTTP 201 for the first request and HTTP 400 for the second.

## API

```js
import { validate, requestId, errorHandler } from './src/index.js';

app.use(requestId());
app.use(express.json({limit:'20kb'}));
app.post('/items', validate({
  title: {type:'string', required:true, minLength:1, maxLength:120},
  quantity: {type:'integer', required:true, min:1}
}), (req,res)=>res.status(201).json(req.body));
app.use(errorHandler());
```

### validate(schema, options)

- Source: body (default), query or params.
- Types: string, number, integer, boolean, array, object.
- String minLength/maxLength; numeric min/max.
- Extra fields rejected unless allowUnknown is true. Prototype-related keys always rejected.
- Strict types: no implicit parsing or coercion. Query and path parameters normally arrive as strings.
- Returns structured 400 errors without echoing submitted values.

### requestId(options)

Sets the X-Request-ID response header and res.locals.requestId. Incoming IDs are ignored by default. Set trustIncoming only if your trusted proxy controls the header.

### errorHandler(options)

Place last, after routes. It returns generic client/server errors, with an optional request ID. An optional logger receives only request method, HTTP status and request ID. Errors after response headers have been sent are delegated.

## Limitations and safe use

Validation is shallow and does not inspect nested objects or array contents. It does not perform authentication, access control, rate limiting, escaping, CSRF protection, SQL injection prevention or body-size enforcement. Have your JSON parser limit request size, use parameterized database queries, configure authorization and review your dependencies. Do not treat this module as a security certification.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Potential improvements: nested schemas, regex constraints with documented resource limits, and real Express integration tests across supported versions.

## License

MIT. See the [LICENSE](LICENSE) file.
