# **PRD — Shrimp Farm CO₂ Project (Input Collection Module)**

## 1. **Objective**

Build an input collection module to capture **all user-provided data** required to later compute lifecycle CO₂ emissions for a shrimp farm.
This module is **input-only** and does **no processing or estimation**.

---

## 3. **User Persona**

* Shrimp farm operator
* Researcher / student
* Aquaculture consultant

User may have **low technical background**, so inputs must be **simple, guided, and constrained**.

---

## 4. **Input Fields & Specifications**

### 4.1 Electricity Sources

Electricity can come from **multiple sources simultaneously**.

```yaml
field_name: electricity_sources
type: array
required: true
min_items: 1
item_schema:
  source_type:
    type: enum
    values:
      - solar
      - wind
      - coal
      - diesel
      - grid
      - hydro
  energy_consumption:
    type: number
    unit: kWh_per_day
    min: 0
  percentage_share:
    type: number
    unit: percent
    min: 0
    max: 100
```

**UI Input Types**

* Source type → Dropdown
* Energy consumption → Number input
* Percentage share → Slider / Number

---

### 4.2 Feed Input (Auto Detection)

Feed information is captured via image upload for ML-based detection.

```yaml
field_name: feed_input
type: image
required: true
accepted_formats:
  - jpg
  - png
  - jpeg
max_size_mb: 10
metadata:
  capture_mode:
    type: enum
    values:
      - camera
      - gallery
```

**UI Input Types**

* Image upload
* Camera capture (mobile)

---

### 4.3 Farm Size

Total farm area.

```yaml
field_name: farm_size
type: number
unit: square_kilometers
required: true
min: 0.0001
step: 0.0001
```

**UI Input Type**

* Numeric input with unit label

---

### 4.4 Shrimp Stocking Capacity

Maximum shrimp capacity of the farm.

```yaml
field_name: shrimp_stocking_capacity
type: integer
unit: number_of_shrimps
required: true
min: 1
```

**UI Input Type**

* Integer input

---

### 4.5 Total Shrimps Stocked

Actual number of shrimps currently stocked.

```yaml
field_name: total_shrimps
type: integer
unit: number_of_shrimps
required: true
min: 1
constraint:
  must_be_less_than_or_equal_to: shrimp_stocking_capacity
```

**UI Input Type**

* Integer input
* Inline validation warning

---

### 4.6 Feeding Frequency

How often feed is applied.

```yaml
field_name: feeding_frequency
type: enum
required: true
values:
  - once_per_day
  - twice_per_day
  - three_times_per_day
  - hourly
  - custom
```

If `custom`:

```yaml
custom_frequency:
  type: number
  unit: feeds_per_day
  min: 1
```

**UI Input Type**

* Dropdown
* Conditional numeric input

---

### 4.7 Feeding Amount Per Use

Feed quantity per feeding event.

```yaml
field_name: feeding_amount_per_use
type: number
unit: kg
required: true
min: 0.01
step: 0.01
```

**UI Input Type**

* Numeric input

---

## 5. **Validation Rules (Mandatory)**

* Electricity percentage sum ≤ 100
* Total shrimps ≤ stocking capacity
* Feeding amount > 0
* Farm size > 0
* At least one electricity source required
* Feed image must be uploaded before submission

---

## 6. **Non-Functional Requirements**

* Mobile-friendly
* Low-bandwidth support
* Offline draft save
* Simple language labels
* Unit hints everywhere

# PROJECT RULES

- USE BUN
- USE SHADCN MCP AND SHADCN UI
- USE CHROME DEVTOOLS MCP FOR DEBUGGING
