# Namulonge Health Centre III Management Information System

## 1. Project Overview

The Namulonge Health Centre III Management Information System (MIS) is a web-based application developed to support the management of patient information and healthcare service records at Namulonge Health Centre III, located in Wakiso District, Uganda.

The system provides a centralised platform for managing patient registration, consultations, laboratory requests and results, medicines, prescriptions, dispensing and administrative reports. It aims to improve record management, information retrieval, accuracy and the efficiency of healthcare service delivery.

1.1 **Scope Consideration: Appointment Management**
### Exclusion of Appointment Management

The system does not include an online appointment booking module. This decision was based on the assessment of the existing healthcare service processes and the priorities identified for the facility. The project primarily addresses the management of patient registration, consultation records, laboratory investigations, prescriptions, medicine dispensing and administrative reporting.

Additionally, the proposed online appointment functionality was not prioritised because the project focuses on improving the facility's existing patient record management processes rather than introducing an online booking process for community members. Appointment management may be considered as a possible enhancement in future versions of the system, depending on the facility's operational requirements and user needs.

## 2. Live System Access

The system is deployed online and can be accessed through the following links:

| Component | Access Link |
|---|---|
| Live Management Information System (Frontend) | https://namulonge-healthcentre-mis-frontend-tau.vercel.app/index.html |
| Backend API (Render) | https://namulonge-healthcentre-mis.onrender.com |

**How to access the system:**

1. Open the frontend link in a web browser.
2. Enter your authorised username and password.
3. Click **Sign In** to access the system.
4. Available functions depend on the user's assigned role.

**Note:** The backend API link is provided for technical verification. Users should access the actual management system through the frontend link.

### 2.1 Hosting Limitations and Initial Loading Time

The backend API of the system is hosted on Render using its free hosting plan. One limitation of this plan is that the service automatically spins down after 15 minutes of inactivity. When a user makes a new request after this period, the service needs to restart, which may take approximately one minute before it becomes available.

Consequently, users may experience a delay when accessing the system for the first time after a period of inactivity. This delay is associated with the hosting plan rather than necessarily indicating a problem with the application. Once the backend service has restarted, subsequent requests should respond normally, subject to network and server conditions.

**Note:** The system is currently hosted using a free-tier service for demonstration and academic project evaluation. Continuous availability and faster response times would require upgrading to a suitable paid hosting plan.

## 3. Network Access Issues and Troubleshooting

During deployment and testing, difficulties were encountered when accessing the online system from different devices. The specific browser error encountered was:

**`DNS_PROBE_FINISHED_NXDOMAIN`**

This error occurs when the browser cannot resolve a domain name to its corresponding IP address. It prevented access to the deployed application, particularly when testing connectivity across different networks.

The problem was addressed by configuring alternative DNS servers on the affected devices.

### 3.1 Windows DNS Configuration

On the Windows computer, the DNS settings were changed to use Google's public DNS servers.

**Procedure:**

1. Open **Control Panel**.
2. Select **Network and Sharing Center**.
3. Click **Change adapter settings**.
4. Right-click the active network connection (Wi-Fi or Ethernet) and select **Properties**.
5. Select **Internet Protocol Version 4 (TCP/IPv4)** and click **Properties**.
6. Leave **Obtain an IP address automatically** selected.
7. Select **Use the following DNS server addresses**.
8. Enter:

| DNS Setting | Address |
|---|---|
| Preferred DNS server | `8.8.8.8` |
| Alternate DNS server | `8.8.4.4` |

9. Click **OK**, then **Close**.

### 3.2 Android DNS Configuration

When accessing the system using an Android phone connected to mobile data, changing DNS settings on the Windows computer did not automatically change the phone's DNS configuration.

The issue was addressed by configuring Android Private DNS to use Cloudflare.

**Procedure:**

1. Open **Settings** on the Android phone.
2. Navigate to **Network & Internet** or search for **Private DNS**.
3. Select **Private DNS**.
4. Choose **Private DNS provider hostname**.
5. Enter:

   `one.one.one.one`

6. Tap **Save**.
7. Reopen the browser and retry accessing the system.

This configuration directs the phone's DNS requests through Cloudflare's DNS service.

### 3.3 iPhone DNS Configuration

For iPhone users, DNS configuration depends on whether the device is connected through Wi-Fi or cellular data.

**For Wi-Fi connections:**

1. Open **Settings**.
2. Select **Wi-Fi**.
3. Tap the information icon (ⓘ) beside the connected network.
4. Select **Configure DNS**.
5. Choose **Manual**.
6. Add the following Cloudflare DNS addresses:

| DNS Setting | Address |
|---|---|
| Primary DNS | `1.1.1.1` |
| Secondary DNS | `1.0.0.1` |

7. Tap **Save** and retry accessing the system.

**For cellular data connections:**

iPhones do not normally provide a direct DNS configuration option for cellular data. Users experiencing DNS resolution problems on mobile data can consult their network provider or use a trusted DNS configuration profile or application that supports cellular connections.

### 3.4 Access Verification

After applying the relevant DNS configuration:

1. Open a browser.
2. Visit the backend API: https://namulonge-healthcentre-mis.onrender.com
3. Once the backend responds, open the frontend: https://namulonge-healthcentre-mis-frontend-tau.vercel.app/index.html
4. Attempt to sign in using authorised credentials.

**Important:** DNS configuration addresses domain name resolution problems. It does not resolve application errors, incorrect login credentials, server outages or database connection failures. If the error persists, further investigation may be necessary.
