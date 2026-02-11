import React, { useEffect, useState } from 'react';
import { Button, Card, Col, DatePicker, Form, Input, List, Modal, Row, Select, Space, Tag, Typography, message, Popconfirm, Table, Tabs } from 'antd';
import { TeamOutlined, UserAddOutlined, PlusOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { shareAPI } from '../utils/api';

const { Title, Text } = Typography;
const { Option } = Select;

const roleLabelMap = {
  owner: '创建者',
  admin: '管理员',
  member: '成员',
  viewer: '只读成员'
};

const mealTypeLabelMap = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐'
};

const sleepQualityLabelMap = {
  excellent: '优秀',
  good: '良好',
  fair: '一般',
  poor: '较差'
};

const formatDate = (value) => {
  if (!value) return '-';
  return dayjs(value).format('YYYY-MM-DD');
};

const formatTime = (value) => {
  if (!value) return '-';
  if (typeof value === 'string') {
    return value.length >= 5 ? value.slice(0, 5) : value;
  }
  return dayjs(value).format('HH:mm');
};

const Shares = () => {
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);
  const [members, setMembers] = useState([]);
  const [membersGroup, setMembersGroup] = useState(null);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [dataMember, setDataMember] = useState(null);
  const [dataGroup, setDataGroup] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [sleepLoading, setSleepLoading] = useState(false);
  const [mealLoading, setMealLoading] = useState(false);
  const [biochemicalLoading, setBiochemicalLoading] = useState(false);
  const [healthData, setHealthData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [sleepData, setSleepData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [mealData, setMealData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [biochemicalData, setBiochemicalData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [groupForm] = Form.useForm();
  const [inviteForm] = Form.useForm();

  const loadGroups = async () => {
    try {
      const res = await shareAPI.getGroups();
      setGroups(Array.isArray(res?.groups) ? res.groups : []);
    } catch (e) {
      message.error('获取共享组失败');
    }
  };

  const loadInvites = async () => {
    try {
      const res = await shareAPI.getInvites();
      setInvites(Array.isArray(res?.invites) ? res.invites : []);
    } catch (e) {
      message.error('获取邀请失败');
    }
  };

  useEffect(() => {
    loadGroups();
    loadInvites();
  }, []);

  const createGroup = async (values) => {
    setLoading(true);
    try {
      await shareAPI.createGroup({ name: values.name });
      groupForm.resetFields();
      message.success('共享组已创建');
      await loadGroups();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '创建共享组失败');
    } finally {
      setLoading(false);
    }
  };

  const openInviteModal = (groupId) => {
    setSelectedGroupId(groupId || null);
    inviteForm.resetFields();
    inviteForm.setFieldsValue({ role: 'member', groupId: groupId || undefined });
    setInviteModalOpen(true);
  };

  const openMembersModal = async (group) => {
    if (!group?.id) return;
    setMembersGroup(group);
    setMembersModalOpen(true);
    setMembersLoading(true);
    try {
      const res = await shareAPI.getMembers(group.id);
      setMembers(Array.isArray(res?.members) ? res.members : []);
    } catch (e) {
      message.error('获取成员失败');
    } finally {
      setMembersLoading(false);
    }
  };

  const handleInviteSubmit = async (values) => {
    const groupId = values.groupId || selectedGroupId;
    if (!groupId) {
      message.error('请选择共享组');
      return;
    }
    setLoading(true);
    try {
      await shareAPI.createInvite(groupId, {
        invitee_account: values.inviteeAccount,
        role: values.role
      });
      setInviteModalOpen(false);
      message.success('邀请已发送');
      await loadInvites();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '发送邀请失败');
    } finally {
      setLoading(false);
    }
  };

  const acceptInvite = async (inviteId) => {
    setLoading(true);
    try {
      await shareAPI.acceptInvite(inviteId);
      message.success('已接受邀请');
      await Promise.all([loadInvites(), loadGroups()]);
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '接受邀请失败');
    } finally {
      setLoading(false);
    }
  };

  const declineInvite = async (inviteId) => {
    setLoading(true);
    try {
      await shareAPI.declineInvite(inviteId);
      message.success('已拒绝邀请');
      await loadInvites();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '拒绝邀请失败');
    } finally {
      setLoading(false);
    }
  };

  const deleteGroup = async (groupId) => {
    setLoading(true);
    try {
      await shareAPI.deleteGroup(groupId);
      message.success('共享组已解散');
      await loadGroups();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '解散共享组失败');
    } finally {
      setLoading(false);
    }
  };

  const leaveGroup = async (groupId) => {
    setLoading(true);
    try {
      await shareAPI.leaveGroup(groupId);
      message.success('已退出共享组');
      await loadGroups();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '退出共享组失败');
    } finally {
      setLoading(false);
    }
  };

  const removeMember = async (groupId, memberId) => {
    setLoading(true);
    try {
      await shareAPI.removeMember(groupId, memberId);
      message.success('成员已移出');
      await openMembersModal(membersGroup);
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '移出成员失败');
    } finally {
      setLoading(false);
    }
  };

  const loadHealthRecords = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setHealthLoading(true);
    try {
      const [startDate, endDate] = range || dateRange || [];
      const res = await shareAPI.getMemberHealthRecords(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: startDate.format('YYYY-MM-DD'),
              end_date: endDate.format('YYYY-MM-DD')
            }
          : {})
      });
      setHealthData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取健康记录失败');
    } finally {
      setHealthLoading(false);
    }
  };

  const loadSleepRecords = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setSleepLoading(true);
    try {
      const [startDate, endDate] = range || dateRange || [];
      const res = await shareAPI.getMemberSleepRecords(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: startDate.format('YYYY-MM-DD'),
              end_date: endDate.format('YYYY-MM-DD')
            }
          : {})
      });
      setSleepData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取睡眠记录失败');
    } finally {
      setSleepLoading(false);
    }
  };

  const loadMealRecords = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setMealLoading(true);
    try {
      const [startDate, endDate] = range || dateRange || [];
      const res = await shareAPI.getMemberMealRecords(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: startDate.format('YYYY-MM-DD'),
              end_date: endDate.format('YYYY-MM-DD')
            }
          : {})
      });
      setMealData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取饮食记录失败');
    } finally {
      setMealLoading(false);
    }
  };

  const loadBiochemicalTests = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setBiochemicalLoading(true);
    try {
      const [startDate, endDate] = range || dateRange || [];
      const res = await shareAPI.getMemberBiochemicalTests(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: startDate.format('YYYY-MM-DD'),
              end_date: endDate.format('YYYY-MM-DD')
            }
          : {})
      });
      setBiochemicalData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取生化记录失败');
    } finally {
      setBiochemicalLoading(false);
    }
  };

  const openDataModal = async (member, group) => {
    setDataMember(member);
    setDataGroup(group);
    setDataModalOpen(true);
    await Promise.all([
      loadHealthRecords(group?.id, member?.user?.id, 1, healthData.pagination.limit, dateRange),
      loadSleepRecords(group?.id, member?.user?.id, 1, sleepData.pagination.limit, dateRange),
      loadMealRecords(group?.id, member?.user?.id, 1, mealData.pagination.limit, dateRange),
      loadBiochemicalTests(group?.id, member?.user?.id, 1, biochemicalData.pagination.limit, dateRange)
    ]);
  };

  useEffect(() => {
    if (!dataModalOpen || !dataGroup?.id || !dataMember?.user?.id) return;
    Promise.all([
      loadHealthRecords(dataGroup.id, dataMember.user.id, 1, healthData.pagination.limit, dateRange),
      loadSleepRecords(dataGroup.id, dataMember.user.id, 1, sleepData.pagination.limit, dateRange),
      loadMealRecords(dataGroup.id, dataMember.user.id, 1, mealData.pagination.limit, dateRange),
      loadBiochemicalTests(dataGroup.id, dataMember.user.id, 1, biochemicalData.pagination.limit, dateRange)
    ]);
  }, [dataModalOpen, dataGroup, dataMember, dateRange]);

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>
        <TeamOutlined /> 共享与邀请
      </Title>
      <Text type="secondary">创建者与管理员可邀请成员，成员与只读成员不可邀请</Text>

      <Row gutter={[12, 12]}>
        <Col xs={24} lg={12}>
          <Card title="创建共享组" style={{ marginBottom: 24 }}>
            <Form form={groupForm} layout="vertical" onFinish={createGroup}>
              <Form.Item name="name" label="共享组名称" rules={[{ required: true, message: '请输入共享组名称' }]}>
                <Input placeholder="例如：家人共享" />
              </Form.Item>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={loading} icon={<PlusOutlined />}>
                  创建共享组
                </Button>
              </Form.Item>
            </Form>
          </Card>

          <Card title="我的共享组">
            <List
              dataSource={groups}
              locale={{ emptyText: '暂无共享组' }}
              renderItem={(item) => {
                const actions = [
                  <Button type="link" size="small" onClick={() => openMembersModal(item)}>
                    查看成员
                  </Button>,
                  ['owner', 'admin'].includes(item.role)
                    ? (
                      <Button type="link" size="small" icon={<UserAddOutlined />} onClick={() => openInviteModal(item.id)}>
                        邀请成员
                      </Button>
                    )
                    : null,
                  item.role === 'owner'
                    ? (
                      <Popconfirm
                        title="确定解散共享组？"
                        description="解散后成员将无法继续访问该共享组"
                        onConfirm={() => deleteGroup(item.id)}
                        okText="解散"
                        cancelText="取消"
                      >
                        <Button type="link" size="small" danger>
                          解散共享组
                        </Button>
                      </Popconfirm>
                    )
                    : (
                      <Popconfirm
                        title="确定退出共享组？"
                        onConfirm={() => leaveGroup(item.id)}
                        okText="退出"
                        cancelText="取消"
                      >
                        <Button type="link" size="small">
                          退出
                        </Button>
                      </Popconfirm>
                    )
                ].filter(Boolean);
                return (
                  <List.Item actions={actions}>
                  <List.Item.Meta
                    title={
                      <Space>
                        <span>{item.name || `共享组 #${item.id}`}</span>
                        <Tag color="blue">{roleLabelMap[item.role] || item.role}</Tag>
                      </Space>
                    }
                    description={`创建者：${item.owner?.name || item.owner?.email || item.owner?.phone || '未知'}`}
                  />
                  </List.Item>
                );
              }}
            />
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="收到的邀请">
            <List
              dataSource={invites}
              locale={{ emptyText: '暂无邀请' }}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Button type="link" size="small" icon={<CheckOutlined />} onClick={() => acceptInvite(item.id)}>
                      接受
                    </Button>,
                    <Button type="link" size="small" danger icon={<CloseOutlined />} onClick={() => declineInvite(item.id)}>
                      拒绝
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <span>{item.group?.name || `共享组 #${item.group?.id || ''}`}</span>
                        <Tag color="purple">{roleLabelMap[item.role] || item.role}</Tag>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size={2}>
                        <Text type="secondary">邀请人：{item.inviter?.name || item.inviter?.email || item.inviter?.phone || '未知'}</Text>
                        <Text type="secondary">过期时间：{item.expires_at ? dayjs(item.expires_at).format('YYYY-MM-DD HH:mm') : '长期有效'}</Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title="邀请成员"
        open={inviteModalOpen}
        onCancel={() => setInviteModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={inviteForm} layout="vertical" onFinish={handleInviteSubmit}>
          <Form.Item name="groupId" label="选择共享组" rules={[{ required: true, message: '请选择共享组' }]}>
            <Select placeholder="选择共享组">
              {groups.map((group) => (
                <Option key={group.id} value={group.id}>
                  {group.name || `共享组 #${group.id}`}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="inviteeAccount" label="邀请账号" rules={[{ required: true, message: '请输入邮箱/手机号/用户名' }]}>
            <Input placeholder="邮箱 / 手机号 / 用户名" />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true, message: '请选择角色' }]}>
            <Select>
              <Option value="admin">管理员</Option>
              <Option value="member">成员</Option>
              <Option value="viewer">只读成员</Option>
            </Select>
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setInviteModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                发送邀请
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`成员列表${membersGroup?.name ? ` - ${membersGroup.name}` : ''}`}
        open={membersModalOpen}
        onCancel={() => setMembersModalOpen(false)}
        footer={null}
        destroyOnClose
        width="90%"
      >
        <List
          loading={membersLoading}
          dataSource={members}
          locale={{ emptyText: '暂无成员' }}
          renderItem={(item) => (
            <List.Item>
              <List.Item.Meta
                title={
                  <Space>
                    <span>{item.user?.name || item.user?.email || item.user?.phone || '成员'}</span>
                    <Tag color="blue">{roleLabelMap[item.role] || item.role}</Tag>
                  </Space>
                }
                description={item.user?.email || item.user?.phone || ''}
              />
              <Space>
                <Button type="link" size="small" onClick={() => openDataModal(item, membersGroup)}>
                  查看数据
                </Button>
                {membersGroup?.role === 'owner' && item.role !== 'owner'
                  ? (
                    <Popconfirm
                      title="确定移出该成员？"
                      onConfirm={() => removeMember(membersGroup.id, item.user?.id)}
                      okText="移出"
                      cancelText="取消"
                    >
                      <Button type="link" size="small" danger>
                        踢出
                      </Button>
                    </Popconfirm>
                  )
                  : null}
              </Space>
            </List.Item>
          )}
        />
      </Modal>

      <Modal
        title={`${dataMember?.user?.name || dataMember?.user?.email || '成员'}的数据`}
        open={dataModalOpen}
        onCancel={() => {
          setDataModalOpen(false);
          setDateRange(null);
        }}
        footer={null}
        destroyOnClose
        width="95%"
      >
        <Space style={{ marginBottom: 12, width: '100%' }} wrap>
          <span>筛选日期</span>
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(value) => setDateRange(value || null)}
            allowClear
          />
          <Button onClick={() => setDateRange(null)}>清空</Button>
        </Space>
        <Tabs
          centered={false}
          items={[
            {
              key: 'health',
              label: '健康记录',
              children: (
                <Table
                  rowKey="id"
                  loading={healthLoading}
                  dataSource={healthData.records}
                  pagination={{
                    current: healthData.pagination.page,
                    pageSize: healthData.pagination.limit,
                    total: healthData.pagination.total,
                    onChange: (page, pageSize) => loadHealthRecords(undefined, undefined, page, pageSize, dateRange)
                  }}
                  scroll={{ x: 'max-content' }}
                  size="small"
                  columns={[
                    { title: '日期', dataIndex: 'record_date', render: formatDate },
                    { title: '体重', dataIndex: 'weight' },
                    { title: '身高', dataIndex: 'height' },
                    { title: '腰围', dataIndex: 'waist_circumference' },
                    { title: '臀围', dataIndex: 'hip_circumference' },
                    { title: '体脂率', dataIndex: 'body_fat_percentage' },
                    { title: '收缩压', dataIndex: 'blood_pressure_systolic' },
                    { title: '舒张压', dataIndex: 'blood_pressure_diastolic' },
                    { title: '心率', dataIndex: 'heart_rate' },
                    { title: '体温', dataIndex: 'body_temperature' },
                    { title: '血糖', dataIndex: 'blood_sugar' },
                    { title: '备注', dataIndex: 'notes' }
                  ]}
                />
              )
            },
            {
              key: 'sleep',
              label: '睡眠记录',
              children: (
                <Table
                  rowKey="id"
                  loading={sleepLoading}
                  dataSource={sleepData.records}
                  pagination={{
                    current: sleepData.pagination.page,
                    pageSize: sleepData.pagination.limit,
                    total: sleepData.pagination.total,
                    onChange: (page, pageSize) => loadSleepRecords(undefined, undefined, page, pageSize, dateRange)
                  }}
                  scroll={{ x: 'max-content' }}
                  size="small"
                  columns={[
                    { title: '日期', dataIndex: 'sleep_date', render: formatDate },
                    { title: '就寝', dataIndex: 'bedtime', render: formatTime },
                    { title: '起床', dataIndex: 'wake_time', render: formatTime },
                    { title: '时长', dataIndex: 'sleep_duration' },
                    { title: '质量', dataIndex: 'sleep_quality', render: (value) => sleepQualityLabelMap[value] || value || '-' },
                    { title: '深度睡眠', dataIndex: 'deep_sleep' },
                    { title: '浅睡眠', dataIndex: 'light_sleep' },
                    { title: '备注', dataIndex: 'notes' }
                  ]}
                />
              )
            },
            {
              key: 'meal',
              label: '饮食记录',
              children: (
                <Table
                  rowKey="id"
                  loading={mealLoading}
                  dataSource={mealData.records}
                  pagination={{
                    current: mealData.pagination.page,
                    pageSize: mealData.pagination.limit,
                    total: mealData.pagination.total,
                    onChange: (page, pageSize) => loadMealRecords(undefined, undefined, page, pageSize, dateRange)
                  }}
                  scroll={{ x: 'max-content' }}
                  size="small"
                  columns={[
                    { title: '日期', dataIndex: 'meal_date', render: formatDate },
                    { title: '类型', dataIndex: 'meal_type', render: (value) => mealTypeLabelMap[value] || value || '-' },
                    { title: '描述', dataIndex: 'food_description' },
                    { title: '卡路里', dataIndex: 'calories' },
                    { title: '蛋白质', dataIndex: 'protein' },
                    { title: '碳水', dataIndex: 'carbohydrates' },
                    { title: '脂肪', dataIndex: 'fat' },
                    { title: '备注', dataIndex: 'notes' }
                  ]}
                />
              )
            },
            {
              key: 'biochemical',
              label: '生化检查',
              children: (
                <Table
                  rowKey="id"
                  loading={biochemicalLoading}
                  dataSource={biochemicalData.records}
                  pagination={{
                    current: biochemicalData.pagination.page,
                    pageSize: biochemicalData.pagination.limit,
                    total: biochemicalData.pagination.total,
                    onChange: (page, pageSize) => loadBiochemicalTests(undefined, undefined, page, pageSize, dateRange)
                  }}
                  scroll={{ x: 'max-content' }}
                  size="small"
                  columns={[
                    { title: '日期', dataIndex: 'test_date', render: formatDate },
                    { title: '类型', dataIndex: 'test_type' },
                    { title: '项目', dataIndex: 'test_name' },
                    { title: '结果', render: (_, record) => record.test_value ?? record.result_value ?? '-' },
                    { title: '单位', render: (_, record) => record.test_unit ?? record.unit ?? '-' },
                    { title: '参考范围', dataIndex: 'reference_range' },
                    { title: '状态', render: (_, record) => (record.is_normal === false ? '异常' : '正常') },
                    { title: '备注', dataIndex: 'notes' }
                  ]}
                />
              )
            }
          ]}
        />
      </Modal>
    </div>
  );
};

export default Shares;
