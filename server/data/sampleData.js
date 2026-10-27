// Sample dataset: 8 students, 3 assignments (with model answers + keywords), and student answers
// of different quality so the AI marks come out spread from poor to excellent.
// Load it with:  npm run seed:sample      (remove it again with: npm run seed:sample:reset)

const DAY = 86400000;

const STUDENTS = [
  { username: "STU2301", name: "Aarav Patil", email: "aarav.patil@sample.edu" },
  { username: "STU2302", name: "Sneha Kulkarni", email: "sneha.kulkarni@sample.edu" },
  { username: "STU2303", name: "Rohan Deshmukh", email: "rohan.deshmukh@sample.edu" },
  { username: "STU2304", name: "Priya Jadhav", email: "priya.jadhav@sample.edu" },
  { username: "STU2305", name: "Omkar Shinde", email: "omkar.shinde@sample.edu" },
  { username: "STU2306", name: "Ananya More", email: "ananya.more@sample.edu" },
  { username: "STU2307", name: "Siddharth Pawar", email: "siddharth.pawar@sample.edu" },
  { username: "STU2308", name: "Neha Gaikwad", email: "neha.gaikwad@sample.edu" },
];

const ASSIGNMENTS = [
  {
    key: "rest",
    title: "Explain REST APIs and Express Middleware",
    subject: "MERN Stack Development",
    classGroup: "TY-CSE-A",
    description: "Explain what a REST API is, the HTTP methods used, and how middleware works in Express. Give examples.",
    maxMarks: 20,
    dueOffsetDays: -5, // already closed, all answers evaluated
    modelAnswer:
      "REST is an architectural style where resources are identified by URLs and manipulated using standard HTTP methods. GET reads a resource, POST creates a resource, PUT updates a resource and DELETE removes a resource. REST APIs are stateless, so every request carries all the information the server needs, and responses are usually returned as JSON with proper status codes. In Express, middleware are functions that receive the request, the response and the next function. They run in order and can modify the request, end the response or call next to pass control on. Examples are express.json to parse the body, cors, authentication middleware that verifies a token, and error handling middleware.",
    keywords: ["REST", "resource", "HTTP", "GET", "POST", "PUT", "DELETE", "stateless", "JSON", "status code", "middleware", "next", "express.json", "authentication"],
  },
  {
    key: "mongo",
    title: "MongoDB Schema Design with Mongoose",
    subject: "MERN Stack Development",
    classGroup: "TY-CSE-A",
    description: "Describe how MongoDB stores data, what Mongoose adds, and when to embed or reference documents.",
    maxMarks: 25,
    dueOffsetDays: -2,
    modelAnswer:
      "MongoDB is a NoSQL document database that stores data as BSON documents inside collections instead of rows in tables. Mongoose is an ODM library for Node.js that adds schemas, validation, middleware hooks and models on top of MongoDB. A schema defines the fields, types and defaults of a document. Data can be embedded inside a parent document when it is small and always read together, and referenced using an ObjectId and populate when it is large, shared or changes often. Indexes improve query speed and unique indexes prevent duplicate values.",
    keywords: ["NoSQL", "document", "BSON", "collection", "Mongoose", "schema", "validation", "model", "embed", "reference", "ObjectId", "populate", "index"],
  },
  {
    key: "react",
    title: "React Hooks and State Management",
    subject: "Frontend Development",
    classGroup: "TY-CSE-B",
    description: "Explain useState and useEffect with examples and say how props differ from state.",
    maxMarks: 20,
    dueOffsetDays: 6, // still open; only a couple of early submissions
    modelAnswer:
      "Hooks are functions that let functional components use state and lifecycle features. useState returns the current state value and a setter function, and calling the setter re-renders the component. useEffect runs side effects such as fetching data or subscriptions after render, and its dependency array controls when it runs; returning a cleanup function removes listeners. Props are read-only inputs passed from a parent component, while state is data owned and changed inside the component.",
    keywords: ["hooks", "useState", "useEffect", "functional component", "re-render", "dependency array", "cleanup", "props", "state", "side effect"],
  },
];

// Answers by student per assignment. Quality varies on purpose.
const ANSWERS = {
  rest: {
    STU2301: "REST is an architectural style in which every resource is identified by a URL. We use the HTTP methods GET to read, POST to create, PUT to update and DELETE to remove a resource. REST is stateless: each request contains everything the server needs, and the server replies in JSON with a proper status code such as 200, 201 or 404. Middleware in Express are functions which get the request, the response and the next function. They run one after another and can change the request, end the response or call next. Examples are express.json for parsing the body, cors, and authentication middleware that verifies a JWT token before the route runs, plus an error handling middleware at the end.",
    STU2302: "A REST API lets the client and the server talk using HTTP. Resources are identified by URLs. GET is used to fetch data, POST to create data, PUT to update data and DELETE to delete data. The API is stateless and returns JSON with status codes. Express middleware are functions with request, response and next. For example express.json parses the JSON body and an authentication middleware checks the token and then calls next.",
    STU2303: "REST API means we send HTTP requests like GET and POST to a server to get or save data. It returns JSON. Middleware in Express is a function that runs between the request and the response. It has next to move to the following function. For example express.json.",
    STU2304: "REST is a way of building web services. We use GET and POST to get and send data. Middleware is code that runs in the middle of the request.",
    STU2305: "REST API is used in web development. It is very important and many companies use it. Express is a framework of Node and it is used to make servers.",
    STU2306: "REST stands for representational state transfer, a style where each resource has its own URL and is handled with the HTTP methods GET, POST, PUT and DELETE. A REST API is stateless, so a request carries all information, and the response is JSON with status codes. Middleware in Express are functions that take request, response and next, execute in sequence and can modify the request or finish the response. I used express.json, cors and authentication middleware that validates a token, then calls next.",
    STU2307: "I do not remember this topic properly.",
    STU2308: "A REST API exposes resources through URLs and uses HTTP methods: GET reads, POST creates, PUT updates, DELETE removes. It is stateless and sends JSON together with status codes. Middleware in Express are functions that receive the request and response and call next to continue to the next function in the chain, for example express.json to read the body.",
  },
  mongo: {
    STU2301: "MongoDB is a NoSQL document database. Data is stored as BSON documents inside collections instead of rows and tables. Mongoose is an ODM for Node.js that provides a schema, validation, middleware hooks and a model on top of MongoDB. The schema defines the fields, types and default values. When data is small and always read with its parent we embed it; when it is large, shared or changes often we keep a reference using ObjectId and use populate to join it. An index makes queries faster, and a unique index stops duplicate values.",
    STU2302: "MongoDB is a NoSQL database where we save documents in collections. Mongoose gives us a schema and a model with validation. We can embed small data in a document or use a reference with ObjectId and populate for bigger data. Indexes make search faster.",
    STU2303: "MongoDB stores data as documents in a collection. Mongoose is a library which has schema and model. Embedding means putting one document in another.",
    STU2304: "MongoDB is a database. Mongoose is used with Node. We make a schema.",
    STU2306: "MongoDB is a NoSQL document database storing BSON documents in collections. Mongoose is an ODM that adds a schema, validation and models. Related data is embedded when it is read together or referenced through an ObjectId with populate when it is shared. Indexes, including unique indexes, speed up queries and avoid duplicates.",
    STU2308: "MongoDB is a NoSQL database and it uses collections and documents. Mongoose provides schema and validation. Reference and embed are two ways to relate data; populate is used with reference.",
  },
  react: {
    STU2301: "Hooks let a functional component use state and lifecycle features. useState gives the current value and a setter, and calling the setter causes a re-render. useEffect runs a side effect such as an API call after render; the dependency array decides when it runs and a cleanup function removes listeners. Props are read-only inputs from the parent, state is owned by the component.",
    STU2306: "useState is a hook for state in a functional component. useEffect is a hook for side effects. Props come from the parent and state is inside the component.",
  },
};

module.exports = { STUDENTS, ASSIGNMENTS, ANSWERS, DAY };
