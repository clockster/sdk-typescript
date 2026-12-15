// Generation of src/generated from openapi/company-v3.json. The output is committed.

// Resource-controller verbs of the operation ids, mapped to the vocabulary of the SDK.
const VERBS = {
  index: 'list',
  show: 'get',
  store: 'create',
  destroy: 'delete',
};

// Operations whose summary names a verb the map cannot reach, and two listings without an `index`.
const OVERRIDES = {
  'company.v3.attendance.store': ['attendance', 'record'],
  'company.v3.files.store': ['files', 'upload'],
  'company.v3.webhooks.secret': ['webhooks', 'rotateSecret'],
  'company.v3.payroll.payslips': ['payroll', 'payslips', 'list'],
  'company.v3.webhooks.events': ['webhooks', 'events', 'list'],
};

// The webhook event names under the document's own set name, left open: the API adds events in
// minor releases.
const EVENT_NAME = 'WebhooksEvent';

const eventRef = () => ({ $ref: `#/components/schemas/${EVENT_NAME}` });

// Moves the document's set of event names into one component and points every event name at it,
// the plain strings of the answers included.
function nameEventSet(spec) {
  const sets = [];

  const visit = (node) => {
    for (const [key, child] of Object.entries(node)) {
      if (child?.['x-clockster-set'] === EVENT_NAME) {
        sets.push(JSON.stringify(child.enum));
        node[key] = eventRef();
      } else if (child && typeof child === 'object') {
        visit(child);
      }
    }
  };

  visit(spec.paths);

  if (sets.length === 0 || new Set(sets).size !== 1) {
    throw new Error('Expected one set of webhook event names in the document.');
  }

  const { schemas } = spec.components;
  const listing = spec.paths['/company/v3/webhooks/events'].get.responses['200'];

  schemas[EVENT_NAME] = {
    type: 'string',
    enum: JSON.parse(sets[0]),
    description: 'A webhook event name: one this version knows, or one the API added since.',
  };
  schemas.WebhookEndpoint.properties.events.items = eventRef();
  schemas.WebhookDelivery.properties.event = eventRef();
  listing.content['application/json'].schema.properties.data.items = eventRef();
}

export default {
  // Object form: a bare string containing a slash is read as a Hey API registry shorthand.
  input: { path: './openapi/company-v3.json' },
  output: {
    path: 'src/generated',
    // Node ESM resolves an import literally, so the emitted extension must be in the import.
    importFileExtension: '.js',
  },
  parser: {
    patch: { input: nameEventSet },
  },
  plugins: [
    {
      name: '@hey-api/typescript',
      $resolvers: {
        // `string & {}` keeps the known names as suggestions, where a bare `string` would absorb them.
        enum: (ctx) => {
          if (ctx.path['~ref'].join('.') !== `components.schemas.${EVENT_NAME}`) {
            return undefined;
          }

          const { $ } = ctx;

          return $.type.or(ctx.nodes.base(ctx), $.type.and($.type('string'), $.type.object()));
        },
      },
    },
    '@hey-api/client-fetch',
    {
      name: '@hey-api/sdk',
      operations: {
        strategy: 'single',
        containerName: 'Clockster',
        methods: 'instance',
        // Segments after `company.v3`; naming by the last one alone collapses two operations.
        nesting: (operation) => {
          if (OVERRIDES[operation.operationId]) {
            return OVERRIDES[operation.operationId];
          }

          const path = operation.operationId.split('.').slice(2);
          const last = path.length - 1;

          path[last] = VERBS[path[last]] ?? path[last];

          return path;
        },
      },
    },
  ],
};
