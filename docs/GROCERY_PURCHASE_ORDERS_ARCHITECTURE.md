# Grocery Purchase Orders Architecture (G045)

## 1. Overview
G045 implements Purchase Orders (`PO-000001`) with independent document, receiving, and invoice-matching lifecycles. Approving or issuing a Purchase Order never mutates physical stock or supplier payables.
