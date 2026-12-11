# Feature plan: Expense tags

## 1. Existing system (Part A)
- Architecture: design/final/architecture.puml, explained in one paragraph.
- Data model: design/final/data-model.puml, explained in one paragraph.
- Request trace: "add an expense" from the React form to the database, naming the actual files.
You may refer to the respective .md file from earlier for this section

## 2. Existing code I will change
A list of the files involved with the change, which will also include the following:
- Brief overview of what each file does
- The changes to be made to the file

## 3. Requirements
- FR-01 … FR-04: 3–5 functional requirements, each with an acceptance criterion (Given / When / Then)
- NFR-01: one nonfunctional requirement (e.g. existing features still work)
- Out of scope: what you will not build

## 4. Design
- Database: details on any new models or fields required for the feature and the migration name
- API: details on any new or changed tRPC procedure(s) and their input validation
- UI: a list of which pages change on the front-end, with a brief description
- Sequence diagram: write to design/final/sequence.puml (UI -> tRPC -> Prisma)